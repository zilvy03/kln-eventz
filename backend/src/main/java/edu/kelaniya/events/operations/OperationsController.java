package edu.kelaniya.events.operations;

import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.*;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static edu.kelaniya.events.operations.Contracts.*;
import static edu.kelaniya.events.operations.OperationsService.*;

@RestController
@RequestMapping("/api")
public class OperationsController {
    private final OperationsService service;
    public OperationsController(OperationsService service) { this.service = service; }

    // Set by Member 01's trusted authentication filter, never read from client headers.
    public record Actor(String id, String role, String societyId, Set<String> venueIds) {
        void admin() { require("admin".equals(role)); }
        String representative() {
            require("society".equals(role) && societyId != null);
            return societyId;
        }
        void officer(String venue) {
            require("officer".equals(role) && venueIds != null && venueIds.contains(venue));
        }
    }

    private Actor authenticated(Actor actor) {
        if (actor == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return actor;
    }

    @ExceptionHandler({OptimisticLockingFailureException.class, DuplicateKeyException.class})
    @ResponseStatus(HttpStatus.CONFLICT)
    void concurrentUpdate() {}

    @GetMapping("/venues")
    Map<String, Venue> venues() { return service.read().venues; }

    @PutMapping("/venues/{id}")
    void venue(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id,
               @Valid @RequestBody Venue input) {
        authenticated(actor).admin();
        service.venue(id, input);
    }

    @DeleteMapping("/venues/{id}")
    void remove(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id) {
        authenticated(actor).admin();
        service.venue(id, null);
    }

    @PostMapping("/venues/availability")
    Map<String, Boolean> availability(@Valid @RequestBody Slot slot) {
        return Map.of("available", service.available(service.read(), slot));
    }

    record Visit(String requestId, Slot slot, Map<String,Report> reports) {}
    record Workspace(Inventory inventory, List<Visit> visits) {}

    @GetMapping("/venues/{id}/workspace")
    Workspace workspace(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id) {
        authenticated(actor).officer(id);
        Campus c = service.read();
        require(find(c.venues, id).managed());
        List<Visit> visits = new ArrayList<>();
        c.bookings.forEach((request, b) -> {
            Slot slot = b.application.slot();
            if (slot != null && slot.venueId().equals(id) && b.state == State.CONFIRMED)
                visits.add(new Visit(request, slot, b.reports));
        });
        return new Workspace(c.inventory.get(id), visits);
    }

    @PutMapping("/venues/{id}/inventory")
    void inventory(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id,
                   @Valid @RequestBody Inventory inventory) {
        authenticated(actor).officer(id);
        service.inventory(id, inventory);
    }

    @PostMapping("/venues/{id}/reports/{request}/{phase}")
    Report report(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id,
                  @PathVariable String request, @PathVariable Phase phase, @Valid @RequestBody ReportInput input) {
        authenticated(actor).officer(id);
        return service.report(id, request, phase, input, actor.id());
    }

    @GetMapping("/public/societies")
    Map<String,Society> societies() { return service.read().societies; }

    @GetMapping("/public/societies/{id}")
    Society society(@PathVariable String id) { return find(service.read().societies, id); }

    @GetMapping({"/public/events", "/public/calendar", "/public/home"})
    List<Listing> events(@RequestParam(required=false) LocalDate from, @RequestParam(required=false) LocalDate to,
                         @RequestParam(required=false) String societyId, @RequestParam(required=false) String category) {
        return listings(false).stream()
            .filter(l -> from == null || !l.slot().date().isBefore(from))
            .filter(l -> to == null || !l.slot().date().isAfter(to))
            .filter(l -> societyId == null || l.societyId().equals(societyId))
            .filter(l -> category == null || l.post().category().equals(category))
            .sorted(Comparator.comparing((Listing l) -> l.slot().date()).thenComparing(l -> l.slot().start()))
            .toList();
    }

    private List<Listing> listings(boolean merchandise) {
        Campus c = service.read();
        List<Listing> result = new ArrayList<>();
        c.bookings.forEach((id,b) -> {
            if (b.publication == Publication.PUBLISHED && c.societies.containsKey(b.application.societyId())
                && merchandise == (b.application.merchandise() != null))
                result.add(service.listing(c,id));
        });
        return result;
    }

    @GetMapping("/public/shop")
    List<Listing> shop() { return listings(true); }

    @GetMapping("/public/events/{id}")
    Listing event(@PathVariable String id) {
        Listing l = service.listing(service.read(), id);
        if (l.slot() == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return l;
    }

    @GetMapping("/public/shop/{id}")
    Listing item(@PathVariable String id) {
        Listing l = service.listing(service.read(), id);
        if (l.merchandise() == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return l;
    }

    record Draft(String id, Application application, Publication publication) {}

    @GetMapping("/society/listings")
    List<Draft> drafts(@RequestAttribute(value="actor", required=false) Actor actor) {
        String society = authenticated(actor).representative();
        List<Draft> drafts = new ArrayList<>();
        service.read().bookings.forEach((id,b) -> {
            if (b.state == State.CONFIRMED && b.application.wantsPublicPost()
                && society.equals(b.application.societyId()))
                drafts.add(new Draft(id, b.application, b.publication));
        });
        return drafts;
    }

    @PutMapping("/society/listings/{id}")
    void edit(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id,
              @RequestParam boolean publish, @Valid @RequestBody Post post) {
        service.publish(id, authenticated(actor).representative(), post,
            publish ? Publication.PUBLISHED : Publication.UNPUBLISHED);
    }

    @DeleteMapping("/admin/publications/{id}")
    void hide(@RequestAttribute(value="actor", required=false) Actor actor, @PathVariable String id) {
        authenticated(actor).admin();
        service.publish(id, null, null, Publication.UNPUBLISHED_BY_ADMIN);
    }

    @PostMapping("/public/checkout")
    @ResponseStatus(HttpStatus.CREATED)
    Order checkout(@Valid @RequestBody Checkout input) { return service.checkout(input); }

    @GetMapping("/society/orders")
    List<Order> orders(@RequestAttribute(value="actor", required=false) Actor actor) {
        String society = authenticated(actor).representative();
        Campus c = service.read();
        return c.orders.values().stream().filter(o ->
            society.equals(c.bookings.get(o.purchase().listingId()).application.societyId())).toList();
    }

    @PatchMapping("/society/orders/{id}/pickup")
    Order pickup(@RequestAttribute(value="actor", required=false) Actor actor,
                 @PathVariable String id, @RequestParam boolean collected) {
        return service.pickup(id, authenticated(actor).representative(), collected);
    }

    record Receipt(PickupStatus status, boolean cancelled) {}
    enum PickupStatus { ORDERED, READY, COLLECTED }

    @GetMapping("/public/orders/{id}")
    Receipt receipt(@PathVariable String id) {
        Campus c = service.read();
        Order order = find(c.orders,id);
        return new Receipt(order.pickedUpAt() != null ? PickupStatus.COLLECTED :
            order.pickupReadyAt() != null ? PickupStatus.READY : PickupStatus.ORDERED,
            c.bookings.get(order.purchase().listingId()).state == State.RELEASED);
    }
}

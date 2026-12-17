package edu.kelaniya.events.operations;

import jakarta.validation.Validator;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import static edu.kelaniya.events.operations.Contracts.*;
import edu.kelaniya.events.operations.Campus.Booking;

@Service
public class OperationsService {
    private final OperationsStore store;
    private final Validator validator;

    public OperationsService(OperationsStore store, Validator validator) {
        this.store = store;
        this.validator = validator;
    }

    Campus read() {
        return store.findById("kelaniya").orElseGet(Campus::new);
    }

    static void check(boolean ok) {
        if (!ok) throw new ResponseStatusException(BAD_REQUEST);
    }

    static void require(boolean ok) {
        if (!ok) throw new ResponseStatusException(FORBIDDEN);
    }

    static void conflict(boolean condition) {
        if (condition) throw new ResponseStatusException(CONFLICT);
    }

    static <T> T find(Map<String,T> map, String id) {
        T item = map.get(id);
        if (item == null) throw new ResponseStatusException(NOT_FOUND);
        return item;
    }

    static String key(String id) {
        check(id != null && id.matches("[A-Za-z0-9_-]{1,100}"));
        return id;
    }

    // Member 01 calls this with verified public profiles only. Null removes the profile.
    public void syncSociety(String id, Society profile) {
        Campus c = read();
        if (profile == null) c.societies.remove(key(id));
        else {
            check(validator.validate(profile).isEmpty());
            c.societies.put(key(id), profile);
        }
        store.save(c);
    }

    void venue(String id, Venue venue) {
        Campus c = read();
        if (venue != null) {
            check(venue.blockedDates().stream().map(Block::date).distinct().count() == venue.blockedDates().size());
        }
        for (Booking b : c.bookings.values()) {
            Slot s = b.application.slot();
            if (s == null || !s.venueId().equals(id) || b.state == State.RELEASED) continue;
            conflict(venue == null || (b.state == State.CONFIRMED && blocked(venue, s)));
        }
        if (venue == null) {
            find(c.venues, id);
            c.venues.remove(id);
            c.inventory.remove(id);
        } else c.venues.put(key(id), venue);
        store.save(c);
    }

    private boolean blocked(Venue venue, Slot s) {
        return venue.blockedDates().stream().anyMatch(d -> d.date().equals(s.date()));
    }

    boolean available(Campus c, Slot s) {
        check(s.start().isBefore(s.end()));
        Venue venue = find(c.venues, s.venueId());
        if (blocked(venue, s)) return false;
        return c.bookings.values().stream().noneMatch(b -> {
            Slot other = b.application.slot();
            return b.state == State.CONFIRMED && other != null
                && other.venueId().equals(s.venueId()) && other.date().equals(s.date())
                && s.start().isBefore(other.end()) && other.start().isBefore(s.end());
        });
    }

    // Member 02 calls these methods directly from its authorized workflow.
    public Reservation submit(String id, Application input) {
        check(input != null && validator.validate(input).isEmpty());
        check((input.slot() == null) != (input.merchandise() == null));
        check(input.merchandise() == null || input.tickets() == null);
        check(!input.wantsPublicPost() || input.post() != null);
        if (input.post() != null) validateLinks(input.post());
        Campus c = read();
        find(c.societies, input.societyId());
        Booking b = c.bookings.getOrDefault(key(id), new Booking());
        conflict(b.state != State.PENDING);
        if (input.slot() != null) conflict(!available(c, input.slot()));
        b.application = input;
        c.bookings.put(id, b);
        store.save(c);
        return new Reservation(id, input.slot(), b.state);
    }

    public Reservation approve(String id, Application reviewed) {
        Campus c = read();
        Booking b = find(c.bookings, id);
        conflict(b.state == State.RELEASED || !b.application.equals(reviewed));
        if (b.state == State.PENDING) {
            find(c.societies, reviewed.societyId());
            if (reviewed.slot() != null) conflict(!available(c, reviewed.slot()));
            b.state = State.CONFIRMED;
            store.save(c);
        }
        return new Reservation(id, reviewed.slot(), b.state);
    }

    public void release(String id) {
        Campus c = read();
        Booking b = find(c.bookings, id);
        b.state = State.RELEASED;
        b.publication = Publication.UNPUBLISHED;
        store.save(c);
    }

    void inventory(String venueId, Inventory input) {
        Campus c = read();
        require(find(c.venues, venueId).managed());
        c.inventory.put(venueId, input);
        store.save(c);
    }

    Report report(String venueId, String id, Phase phase, ReportInput input, String officer) {
        Campus c = read();
        Booking b = find(c.bookings, id);
        require(find(c.venues, venueId).managed() && b.application.slot() != null
            && venueId.equals(b.application.slot().venueId()));
        conflict(b.state != State.CONFIRMED || b.reports.containsKey(phase.name()));
        conflict(phase == Phase.AFTER && !b.reports.containsKey("BEFORE"));
        Report report = new Report(input, officer, Instant.now());
        b.reports.put(phase.name(), report);
        store.save(c);
        return report;
    }

    private void validateLinks(Post post) {
        for (String url : new String[]{post.registrationUrl(), post.externalTicketUrl(), post.poster()}) {
            if (url != null && !url.isBlank())
                check(url.matches("https?://[^\\s]+|/[a-zA-Z0-9_./-]+"));
        }
    }

    void publish(String id, String society, Post post, Publication action) {
        Campus c = read();
        Booking b = find(c.bookings, id);
        Application a = b.application;
        conflict(b.state != State.CONFIRMED || !a.wantsPublicPost());
        if (action != Publication.UNPUBLISHED_BY_ADMIN) {
            require(a.societyId().equals(society));
            find(c.societies, society);
            conflict(b.publication == Publication.UNPUBLISHED_BY_ADMIN);
        }
        if (post != null) {
            validateLinks(post);
            b.application = new Application(society, true, a.slot(), a.merchandise(), a.tickets(),
                a.allowOutside(), post);
        }
        b.publication = action;
        store.save(c);
    }

    Listing listing(Campus c, String id) {
        Booking b = find(c.bookings, id);
        Application a = b.application;
        if (b.state != State.CONFIRMED || !a.wantsPublicPost() || b.publication != Publication.PUBLISHED)
            throw new ResponseStatusException(NOT_FOUND);
        Society society = find(c.societies, a.societyId());
        Merchandise m = a.merchandise();
        return new Listing(id, a.societyId(), society.name(), society.faculty(),
            a.slot() == null ? null : find(c.venues, a.slot().venueId()).name(),
            a.slot(), a.post(), a.tickets(), m == null ? null : new Merchandise(m.price(), m.stock()-b.sold),
            a.allowOutside());
    }

    Order checkout(Checkout input) {
        Campus c = read();
        Listing l = listing(c, input.listingId());
        Booking b = c.bookings.get(l.id());
        boolean outside = input.audience() == Audience.outside;
        require(!outside || l.allowOutside());
        BigDecimal price;
        if (l.merchandise() != null) {
            check(input.tierIndex() == null);
            conflict(input.quantity() > l.merchandise().stock());
            price = l.merchandise().price();
        } else {
            Integer i = input.tierIndex();
            check(l.tickets() != null && l.tickets().ticketFormat() != Format.PRINTED
                && i != null && i >= 0 && i < l.tickets().tiers().size());
            Tier tier = l.tickets().tiers().get(i);
            price = outside && tier.outsidePrice() != null ? tier.outsidePrice() : tier.price();
            Integer capacity = c.venues.get(l.slot().venueId()).capacity();
            conflict(capacity != null && input.quantity() > capacity - b.sold);
        }
        b.sold = Math.addExact(b.sold, input.quantity());
        Order order = new Order(UUID.randomUUID().toString(), input, price.multiply(BigDecimal.valueOf(input.quantity())),
            Instant.now(), null, null);
        c.orders.put(order.id(), order);
        store.save(c);
        return order;
    }

    Order pickup(String id, String society, boolean collected) {
        Campus c = read();
        Order old = find(c.orders, id);
        Booking b = find(c.bookings, old.purchase().listingId());
        require(b.application.societyId().equals(society));
        conflict(b.state != State.CONFIRMED || b.application.merchandise() == null
            || old.pickedUpAt() != null || collected != (old.pickupReadyAt() != null));
        Order updated = new Order(id, old.purchase(), old.total(), old.createdAt(),
            collected ? old.pickupReadyAt() : Instant.now(), collected ? Instant.now() : null);
        c.orders.put(id, updated);
        store.save(c);
        return updated;
    }
}

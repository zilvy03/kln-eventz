package edu.kelaniya.events.operations;

import jakarta.validation.Validation;
import java.time.*;
import java.math.BigDecimal;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.web.server.ResponseStatusException;
import static edu.kelaniya.events.operations.Contracts.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

class OperationsTest {
    OperationsService service;
    OperationsController api;
    final LocalDate day = LocalDate.of(2030,1,10);
    final Post post = new Post("Show","Arts","Concert","/poster.webp",null,null,null);
    final Venue hall = new Venue("Hall",Kind.UNIVERSITY,"Campus",2,List.of(),"",true,List.of());

    OperationsStore repository() {
        return new OperationsStore() {
            Campus data;
            public Optional<Campus> findById(String id) { return Optional.ofNullable(data); }
            public Campus save(Campus data) { return this.data = data; }
        };
    }

    @BeforeEach void setup() {
        service = new OperationsService(repository(), Validation.buildDefaultValidatorFactory().getValidator());
        api = new OperationsController(service);
        service.syncSociety("s",new Society("Club","Science",null,null));
        service.venue("a",hall);
        service.venue("b",hall);
    }

    Application event(String venue, int hour, boolean visible) {
        Slot slot = new Slot(venue,day,LocalTime.of(hour,0),LocalTime.of(hour+2,0));
        return new Application("s",visible,slot,null,null,false,visible ? post : null);
    }

    void approved(String id, Application app) {
        service.submit(id,app);
        service.approve(id,app);
    }

    void fails(int code, Runnable action) {
        assertEquals(code,assertThrows(ResponseStatusException.class,action::run).getStatusCode().value());
    }

    @Test void httpContract() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(api).build();
        mvc.perform(delete("/api/venues/a").header("role","admin")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/venues/availability").contentType("application/json").content("""
            {"venueId":"a","date":"2030-01-10","start":"09:00","end":"11:00"}
            """)).andExpect(status().isOk()).andExpect(jsonPath("$.available").value(true));
        mvc.perform(post("/api/public/checkout").contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest());
        mvc.perform(get("/api/public/events")).andExpect(content().json("[]"));
    }

    @Test void rescheduleAndConfirm() {
        Application old = event("a",9,true), moved = event("b",10,true), other = event("b",11,true);
        service.submit("1",old);
        service.submit("1",moved);
        fails(409,()->service.approve("1",old));
        service.submit("2",other);
        service.approve("1",moved);
        fails(409,()->service.approve("2",other));
        assertTrue(service.available(service.read(),old.slot()));
        assertTrue(service.available(service.read(),event("b",12,true).slot()));
        service.release("1");
        service.approve("2",other);
    }

    @Test void maintenance() {
        Application app = event("a",9,false);
        service.submit("r",app);
        Venue closed = new Venue("Hall",Kind.UNIVERSITY,"Campus",2,List.of(),"",true,
            List.of(new Block(day,Reason.MAINTENANCE,"repair")));
        service.venue("a",closed);
        fails(409,()->service.approve("r",app));
        service.venue("a",hall);
        service.approve("r",app);
        fails(409,()->service.venue("a",closed));
    }

    @Test void privacyAndModeration() {
        approved("private",event("a",9,false));
        fails(409,()->service.publish("private","s",post,Publication.PUBLISHED));
        approved("public",event("b",9,true));
        fails(403,()->service.publish("public","other",post,Publication.PUBLISHED));
        service.publish("public","s",post,Publication.PUBLISHED);
        assertEquals(1,api.events(day,day,"s","Arts").size());
        service.publish("public",null,null,Publication.UNPUBLISHED_BY_ADMIN);
        fails(404,()->api.event("public"));
        fails(409,()->service.publish("public","s",post,Publication.PUBLISHED));
        assertTrue(api.events(null,null,null,null).isEmpty());
    }

    @Test void ordersAndPickup() {
        approved("shirt",new Application("s",true,null,new Merchandise(new BigDecimal("500.25"),2),null,false,post));
        service.publish("shirt","s",post,Publication.PUBLISHED);
        Checkout purchase = new Checkout("shirt",null,Audience.campus,2,"a@example.org");
        Order order = service.checkout(purchase);
        assertEquals(new BigDecimal("1000.50"),order.total());
        assertEquals(0,api.item("shirt").merchandise().stock());
        fails(409,()->service.checkout(purchase));
        fails(403,()->service.pickup(order.id(),"other",false));
        fails(409,()->service.pickup(order.id(),"s",true));
        service.pickup(order.id(),"s",false);
        service.pickup(order.id(),"s",true);
        assertEquals("COLLECTED",api.receipt(order.id()).status().name());
        service.release("shirt");
        assertTrue(api.shop().isEmpty());
    }

    @Test void ticketsAndCancellation() {
        Tickets tickets = new Tickets(Format.BOTH,"Office",List.of(new Tier("A",BigDecimal.valueOf(500),BigDecimal.valueOf(700))));
        approved("show",new Application("s",true,event("a",9,true).slot(),null,tickets,true,post));
        service.publish("show","s",post,Publication.PUBLISHED);
        Checkout input = new Checkout("show",0,Audience.outside,2,"a@example.org");
        assertEquals(BigDecimal.valueOf(1400),service.checkout(input).total());
        fails(409,()->service.checkout(input));
        service.release("show");
        fails(404,()->api.event("show"));
        fails(404,()->service.checkout(input));
    }

    @Test void assignedOfficersOnly() {
        approved("r",event("a",9,false));
        var officer = new OperationsController.Actor("user","officer",null,Set.of("a"));
        fails(401,()->api.workspace(null,"a"));
        fails(403,()->api.workspace(officer,"b"));
        fails(403,()->api.venue(officer,"a",hall));
        api.inventory(officer,"a",new Inventory(2,1,1,""));
        ReportInput condition = new ReportInput("clean","working");
        fails(409,()->api.report(officer,"a","r",Phase.AFTER,condition));
        for (Phase phase : Phase.values()) api.report(officer,"a","r",phase,condition);
        assertEquals(2,api.workspace(officer,"a").visits().getFirst().reports().size());
    }
}

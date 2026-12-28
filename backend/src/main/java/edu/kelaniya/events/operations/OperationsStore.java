package edu.kelaniya.events.operations;

import java.util.*;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.Version;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.repository.Repository;
import static edu.kelaniya.events.operations.Contracts.*;

interface OperationsStore extends Repository<Campus, String> {
    Optional<Campus> findById(String id);
    Campus save(Campus data);
}

// A single versioned aggregate keeps cross-venue moves and checkout atomic on standalone MongoDB.
@Document("campus_operations")
class Campus {
    @Id String id = "kelaniya";
    @Version Long revision;
    Map<String, Venue> venues = new LinkedHashMap<>();
    Map<String, Inventory> inventory = new HashMap<>();
    Map<String, Society> societies = new LinkedHashMap<>();
    Map<String, Booking> bookings = new LinkedHashMap<>();
    Map<String, Order> orders = new LinkedHashMap<>();

    static class Booking {
        Application application;
        State state = State.PENDING;
        Publication publication = Publication.UNPUBLISHED;
        Map<String, Report> reports = new HashMap<>();
        int sold;
    }
}

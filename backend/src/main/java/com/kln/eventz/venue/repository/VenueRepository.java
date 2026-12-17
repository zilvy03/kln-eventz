
package com.kln.eventz.venue.repository;

import com.kln.eventz.venue.model.Venue;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface VenueRepository extends MongoRepository<Venue, String> {
}

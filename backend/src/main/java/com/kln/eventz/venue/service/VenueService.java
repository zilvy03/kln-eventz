
package com.kln.eventz.venue.service;

import com.kln.eventz.venue.model.Venue;
import com.kln.eventz.venue.repository.VenueRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class VenueService {

    private final VenueRepository venueRepository;

    public VenueService(VenueRepository venueRepository) {
        this.venueRepository = venueRepository;
    }

    public Venue createVenue(Venue venue) {
        return venueRepository.save(venue);
    }

    public List<Venue> getAllVenues() {
        return venueRepository.findAll();
    }

    public Venue getVenueById(String id) {
        return venueRepository.findById(id)
                .orElseThrow(() ->
                        new RuntimeException("Venue not found: " + id));
    }

    public Venue updateVenue(String id, Venue updatedVenue) {
        Venue existingVenue = getVenueById(id);

        existingVenue.setName(updatedVenue.getName());
        existingVenue.setLocation(updatedVenue.getLocation());
        existingVenue.setDescription(updatedVenue.getDescription());
        existingVenue.setCapacity(updatedVenue.getCapacity());
        existingVenue.setFacilities(updatedVenue.getFacilities());
        existingVenue.setActive(updatedVenue.isActive());

        return venueRepository.save(existingVenue);
    }

    public void deleteVenue(String id) {
        Venue venue = getVenueById(id);
        venueRepository.delete(venue);
    }
}

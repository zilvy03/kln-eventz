package edu.kelaniya.events.commerce.repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import edu.kelaniya.events.commerce.entity.Product;

public interface ProductRepository
        extends JpaRepository<Product, Long> {

    List<Product> findBySocietyIdAndDeletedFalse(
            String societyId
    );

    List<Product> findByPublishedTrueAndDeletedFalseAndSaleEndDateAfter(
            OffsetDateTime currentTime
    );

    Optional<Product> findByIdAndDeletedFalse(Long id);
}
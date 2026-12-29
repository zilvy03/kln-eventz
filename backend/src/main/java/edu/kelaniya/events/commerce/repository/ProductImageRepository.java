package edu.kelaniya.events.commerce.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import edu.kelaniya.events.commerce.entity.ProductImage;

public interface ProductImageRepository
        extends JpaRepository<ProductImage, Long> {
}
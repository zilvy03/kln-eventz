package edu.kelaniya.events.commerce.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

public record ProductResponse(

    Long id,
    String societyId,
    String name,
    String description,
    BigDecimal price,
    Integer stockQuantity,
    String imageUrl,
    OffsetDateTime saleEndDate,
    boolean published,
    OffsetDateTime createdAt,
    OffsetDateTime updatedAt

) {}
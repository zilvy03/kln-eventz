package edu.kelaniya.events.commerce.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record ProductRequest(

        @NotBlank(message = "Product name is required")
        @Size(
                max = 200,
                message = "Product name cannot exceed 200 characters"
        )
        String name,

        @Size(
                max = 5000,
                message = "Description cannot exceed 5000 characters"
        )
        String description,

        @NotNull(message = "Price is required")
        @PositiveOrZero(message = "Price cannot be negative")
        @Digits(
                integer = 10,
                fraction = 2,
                message = "Invalid price format"
        )
        BigDecimal price,

        @NotNull(message = "Stock quantity is required")
        @PositiveOrZero(message = "Stock cannot be negative")
        Integer stockQuantity,

        @Size(max = 2048, message = "Image URL is too long")
        @Pattern(
                regexp = "^(https?://[^\\s]+|/api/products/[0-9]+/image)$",
                message = "Invalid image URL"
        )
        String imageUrl,

        @NotNull(message = "Sale end date is required")
        @Future(message = "Sale end date must be in the future")
        OffsetDateTime saleEndDate

) {}
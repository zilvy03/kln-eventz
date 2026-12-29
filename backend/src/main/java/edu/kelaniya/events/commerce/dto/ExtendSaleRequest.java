package edu.kelaniya.events.commerce.dto;

import java.time.OffsetDateTime;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;

public record ExtendSaleRequest(

        @NotNull(message = "Sale end date is required") @Future(message = "Sale end date must be in the future") OffsetDateTime saleEndDate

) {
}
package edu.kelaniya.events.operations;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.math.BigDecimal;
import org.springframework.data.mongodb.core.mapping.Field;
import static org.springframework.data.mongodb.core.mapping.FieldType.DECIMAL128;
import java.util.List;

public final class Contracts {
    private Contracts() {}

    public enum Reason { MAINTENANCE, UNAVAILABLE }
    public enum State { PENDING, CONFIRMED, RELEASED }
    public enum Publication { UNPUBLISHED, PUBLISHED, UNPUBLISHED_BY_ADMIN }
    public enum Format { ELECTRONIC, PRINTED, BOTH }
    public enum Phase { BEFORE, AFTER }
    public enum Audience { campus, outside }
    public enum Kind { UNIVERSITY, EXTERNAL }

    public record Block(@NotNull LocalDate date, @NotNull Reason reason, @Size(max=300) String note) {}
    public record Venue(@NotBlank String name, @NotNull Kind kind, @NotBlank String location,
                        @Positive Integer capacity, @NotNull List<String> facilities, String rules,
                        boolean managed, @NotNull List<@Valid @NotNull Block> blockedDates) {}
    public record Inventory(@Min(0) int seats, @Min(0) int tables, @Min(0) int projectors, String other) {}
    public record ReportInput(@NotBlank String venue, @NotBlank String equipment) {}
    public record Report(ReportInput condition, String officer, Instant at) {}
    public record Society(@NotBlank String name, @NotBlank String faculty, String description, String logo) {}
    public record Slot(@NotBlank String venueId, @NotNull LocalDate date,
                       @NotNull LocalTime start, @NotNull LocalTime end) {}
    public record Tier(@NotBlank String name,
                       @Field(targetType=DECIMAL128) @NotNull @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal price,
                       @Field(targetType=DECIMAL128) @PositiveOrZero @Digits(integer=10,fraction=2) BigDecimal outsidePrice) {}
    public record Tickets(@NotNull Format ticketFormat, String printedTicketDetails,
                          @NotEmpty List<@NotNull @Valid Tier> tiers) {}
    public record Merchandise(@Field(targetType=DECIMAL128) @NotNull @Positive @Digits(integer=10,fraction=2) BigDecimal price,
                              @PositiveOrZero int stock) {}
    public record Post(@NotBlank String title, @NotBlank String category, @NotBlank String description,
                       @Size(max=1024) String poster, String contact, String registrationUrl,
                       String externalTicketUrl) {}
    // Only the approval service supplies the society, publication consent and commercial terms.
    public record Application(@NotBlank String societyId, boolean wantsPublicPost,
                              @Valid Slot slot, @Valid Merchandise merchandise,
                              @Valid Tickets tickets, boolean allowOutside, @Valid Post post) {}
    public record Checkout(@NotBlank String listingId, Integer tierIndex, @NotNull Audience audience,
                           @Min(1) @Max(100) int quantity, @Email @NotBlank String buyerEmail) {}
    public record Order(String id, Checkout purchase, @Field(targetType=DECIMAL128) BigDecimal total, Instant createdAt,
                        Instant pickupReadyAt, Instant pickedUpAt) {}
    public record Listing(String id, String societyId, String organizerName, String faculty,
                          String venueName, Slot slot, Post post, Tickets tickets,
                          Merchandise merchandise, boolean allowOutside) {}
    public record Reservation(String requestId, Slot slot, State status) {}
}

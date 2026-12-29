package edu.kelaniya.events.commerce.controller;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import org.mockito.Mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.server.ResponseStatusException;

import edu.kelaniya.events.commerce.dto.ProductResponse;
import edu.kelaniya.events.commerce.exception.CommerceExceptionHandler;
import edu.kelaniya.events.commerce.service.ProductService;
import edu.kelaniya.events.operations.controller.OperationsController.Actor;

@ExtendWith(MockitoExtension.class)
class ProductControllerTest {

    @Mock
    private ProductService productService;

    private MockMvc mockMvc;
    private ProductResponse product;
    private Actor actor;

    @BeforeEach
    void setUp() {

        ProductController controller =
                new ProductController(productService);

        mockMvc = MockMvcBuilders
                .standaloneSetup(controller)
                .setControllerAdvice(
                        new CommerceExceptionHandler()
                )
                .build();

        actor = new Actor(
                "USER001",
                "society",
                "SOC001",
                Set.of()
        );

        product = new ProductResponse(
                1L,
                "SOC001",
                "University T-Shirt",
                "Official merchandise",
                new BigDecimal("1500.00"),
                100,
                null,
                OffsetDateTime.now().plusDays(30),
                true,
                OffsetDateTime.now(),
                OffsetDateTime.now()
        );
    }

    private String validRequest() {

        return """
                {
                    "name": "University T-Shirt",
                    "description": "Official merchandise",
                    "price": 1500.00,
                    "stockQuantity": 100,
                    "imageUrl": null,
                    "saleEndDate": "%s"
                }
                """.formatted(
                    OffsetDateTime.now().plusDays(30)
                );
    }

    @Test
    void shouldReturnAvailableProducts() throws Exception {

        when(productService.getAvailableProducts())
                .thenReturn(List.of(product));

        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(1))
                .andExpect(jsonPath("$[0].name")
                        .value("University T-Shirt"));
    }

    @Test
    void shouldReturnProductById() throws Exception {

        when(productService.getProductById(1L))
                .thenReturn(product);

        mockMvc.perform(get("/api/products/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.price").value(1500.00));
    }

    @Test
    void shouldReturnNotFound() throws Exception {

        when(productService.getProductById(999L))
                .thenThrow(new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not found"
                ));

        mockMvc.perform(get("/api/products/999"))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldCreateProduct() throws Exception {

        when(productService.createProduct(
                any(), eq("SOC001")))
                .thenReturn(product);

        mockMvc.perform(post("/api/products")
                        .requestAttr("actor", actor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    void shouldRejectUnauthenticatedCreation()
            throws Exception {

        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isUnauthorized());

        verifyNoInteractions(productService);
    }

    @Test
    void shouldRejectInvalidProduct() throws Exception {

        String invalidRequest = """
                {
                    "name": "",
                    "price": -100,
                    "stockQuantity": -10
                }
                """;

        mockMvc.perform(post("/api/products")
                        .requestAttr("actor", actor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(invalidRequest))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.price").exists());
    }

    @Test
    void shouldUpdateProduct() throws Exception {

        when(productService.updateProduct(
                eq(1L), any(), eq("SOC001")))
                .thenReturn(product);

        mockMvc.perform(put("/api/products/1")
                        .requestAttr("actor", actor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validRequest()))
                .andExpect(status().isOk());
    }

    @Test
    void shouldDeleteProduct() throws Exception {

        mockMvc.perform(delete("/api/products/1")
                        .requestAttr("actor", actor))
                .andExpect(status().isNoContent());

        verify(productService)
                .deleteProduct(1L, "SOC001");
    }

    @Test
    void shouldPublishProduct() throws Exception {

        when(productService.updatePublishStatus(
                1L, true, "SOC001"))
                .thenReturn(product);

        mockMvc.perform(
                        patch("/api/products/1/publish")
                                .param("published", "true")
                                .requestAttr("actor", actor)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.published").value(true));
    }

    @Test
    void shouldGetSocietyProducts() throws Exception {

        when(productService.getSocietyProducts("SOC001"))
                .thenReturn(List.of(product));

        mockMvc.perform(get("/api/products/society")
                        .requestAttr("actor", actor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].societyId")
                        .value("SOC001"));
    }

    @Test
    void shouldRejectNonRepresentative() throws Exception {

        Actor officer = new Actor(
                "USER002",
                "officer",
                null,
                Set.of()
        );

        mockMvc.perform(get("/api/products/society")
                        .requestAttr("actor", officer))
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldExtendSaleDate() throws Exception {

        when(productService.extendSaleEndDate(
                eq(1L), any(), eq("SOC001")))
                .thenReturn(product);

        String body = """
                {
                    "saleEndDate": "%s"
                }
                """.formatted(
                    OffsetDateTime.now().plusDays(90)
                );

        mockMvc.perform(patch("/api/products/1/extend")
                        .requestAttr("actor", actor)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk());
    }
}
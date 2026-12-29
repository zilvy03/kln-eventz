package edu.kelaniya.events.commerce.integration;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.time.OffsetDateTime;
import java.util.Set;
import java.util.UUID;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import edu.kelaniya.events.commerce.entity.Product;
import edu.kelaniya.events.commerce.repository.ProductRepository;
import edu.kelaniya.events.commerce.service.ProductApprovalService;
import edu.kelaniya.events.operations.controller.OperationsController.Actor;

import jakarta.persistence.EntityManager;

import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.when;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ProductIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private JsonMapper jsonMapper;

    @MockitoBean
    private ProductApprovalService approvalService;

    private MockMvc mockMvc;
    private Actor actor;
    private String societyId;

    @BeforeEach
    void setUp() {

        String databaseName = jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        );

        assertEquals("kelaniya_events_test", databaseName);

        mockMvc = MockMvcBuilders
                .webAppContextSetup(context)
                .build();

        societyId = "TEST-" + UUID.randomUUID();

        actor = new Actor(
                "USER001",
                "society",
                societyId,
                Set.of()
        );
    }

    private String productRequest(
            String name,
            int stock) {

        return """
                {
                    "name": "%s",
                    "description": "Integration test product",
                    "price": 1500.00,
                    "stockQuantity": %d,
                    "imageUrl": null,
                    "saleEndDate": "%s"
                }
                """.formatted(
                    name,
                    stock,
                    OffsetDateTime.now().plusDays(30)
                );
    }

    private Long createProduct() throws Exception {

        String response = mockMvc.perform(
                        post("/api/products")
                                .requestAttr("actor", actor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(productRequest(
                                        "University T-Shirt",
                                        100
                                ))
                )
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.published").value(false))
                .andExpect(jsonPath("$.societyId").value(societyId))
                .andReturn()
                .getResponse()
                .getContentAsString();

        entityManager.flush();
        entityManager.clear();

        return jsonMapper.readTree(response)
                .get("id")
                .asLong();
    }

    private void publishProduct(Long id) throws Exception {

        when(approvalService.isApproved(id))
                .thenReturn(true);

        mockMvc.perform(
                        patch("/api/products/{id}/publish", id)
                                .requestAttr("actor", actor)
                                .param("published", "true")
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.published").value(true));

        entityManager.flush();
        entityManager.clear();
    }

    @Test
    void shouldCreateAndSaveProduct() throws Exception {

        Long id = createProduct();

        Product saved = productRepository
                .findById(id)
                .orElseThrow();

        assertEquals("University T-Shirt", saved.getName());
        assertEquals(societyId, saved.getSocietyId());
        assertEquals(100, saved.getStockQuantity());
        assertFalse(saved.isPublished());
        assertFalse(saved.isDeleted());
    }

    @Test
    void shouldHideUnpublishedProduct() throws Exception {

        Long id = createProduct();

        mockMvc.perform(get("/api/products/{id}", id))
                .andExpect(status().isNotFound());
    }

    @Test
    void shouldPublishAndRetrieveProduct() throws Exception {

        Long id = createProduct();

        publishProduct(id);

        mockMvc.perform(get("/api/products/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name")
                        .value("University T-Shirt"))
                .andExpect(jsonPath("$.published").value(true));
    }

    @Test
    void shouldRejectUnapprovedProduct() throws Exception {

        Long id = createProduct();

        when(approvalService.isApproved(id))
                .thenReturn(false);

        mockMvc.perform(
                        patch("/api/products/{id}/publish", id)
                                .requestAttr("actor", actor)
                                .param("published", "true")
                )
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldUpdateExistingProduct() throws Exception {

        Long id = createProduct();

        mockMvc.perform(
                        put("/api/products/{id}", id)
                                .requestAttr("actor", actor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(productRequest(
                                        "Updated T-Shirt",
                                        50
                                ))
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name")
                        .value("Updated T-Shirt"))
                .andExpect(jsonPath("$.stockQuantity")
                        .value(50));

        entityManager.flush();
        entityManager.clear();

        Product updated = productRepository
                .findById(id)
                .orElseThrow();

        assertEquals("Updated T-Shirt", updated.getName());
        assertEquals(50, updated.getStockQuantity());
    }

    @Test
    void shouldPreventOtherSocietyEditing()
            throws Exception {

        Long id = createProduct();

        Actor anotherSociety = new Actor(
                "USER002",
                "society",
                "OTHER-SOCIETY",
                Set.of()
        );

        mockMvc.perform(
                        put("/api/products/{id}", id)
                                .requestAttr("actor", anotherSociety)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(productRequest(
                                        "Unauthorized Update",
                                        10
                                ))
                )
                .andExpect(status().isForbidden());
    }

    @Test
    void shouldExtendSaleEndDate() throws Exception {

        Long id = createProduct();

        OffsetDateTime newDate =
                OffsetDateTime.now().plusDays(90).withNano(0);

        String body = """
                {
                    "saleEndDate": "%s"
                }
                """.formatted(newDate);

        mockMvc.perform(
                        patch("/api/products/{id}/extend", id)
                                .requestAttr("actor", actor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(body)
                )
                .andExpect(status().isOk());

        entityManager.flush();
        entityManager.clear();

        Product product = productRepository
                .findById(id)
                .orElseThrow();

        assertTrue(
                newDate.isEqual(product.getSaleEndDate())
        );
    }

    @Test
    void shouldGetOnlyOwnSocietyProducts()
            throws Exception {

        createProduct();

        mockMvc.perform(
                        get("/api/products/society")
                                .requestAttr("actor", actor)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].societyId")
                        .value(societyId));
    }

    @Test
    void shouldSoftDeleteProduct() throws Exception {

        Long id = createProduct();

        publishProduct(id);

        mockMvc.perform(
                        delete("/api/products/{id}", id)
                                .requestAttr("actor", actor)
                )
                .andExpect(status().isNoContent());

        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(get("/api/products/{id}", id))
                .andExpect(status().isNotFound());

        Product deleted = productRepository
                .findById(id)
                .orElseThrow();

        assertTrue(deleted.isDeleted());
        assertFalse(deleted.isPublished());
    }

    @Test
    void shouldRejectUnauthenticatedRequest()
            throws Exception {

        mockMvc.perform(
                        post("/api/products")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(productRequest(
                                        "Unauthorized Product",
                                        10
                                ))
                )
                .andExpect(status().isUnauthorized());
    }

    @Test
    void shouldRejectInvalidRequest() throws Exception {

        String invalidBody = """
                {
                    "name": "",
                    "price": -100,
                    "stockQuantity": -5
                }
                """;

        mockMvc.perform(
                        post("/api/products")
                                .requestAttr("actor", actor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(invalidBody)
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.name").exists())
                .andExpect(jsonPath("$.errors.price").exists())
                .andExpect(jsonPath("$.errors.stockQuantity")
                        .exists());
    }

    @Test
    void shouldUploadAndRetrieveImage()
            throws Exception {

        Long id = createProduct();

        publishProduct(id);

        BufferedImage image = new BufferedImage(
                20,
                20,
                BufferedImage.TYPE_INT_RGB
        );

        ByteArrayOutputStream output =
                new ByteArrayOutputStream();

        ImageIO.write(image, "png", output);

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "product.png",
                "image/png",
                output.toByteArray()
        );

        mockMvc.perform(
                        multipart("/api/products/{id}/image", id)
                                .file(file)
                                .requestAttr("actor", actor)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.imageUrl")
                        .value("/api/products/" + id + "/image"));

        entityManager.flush();
        entityManager.clear();

        mockMvc.perform(
                        get("/api/products/{id}/image", id)
                )
                .andExpect(status().isOk())
                .andExpect(content()
                        .contentType(MediaType.IMAGE_PNG));
    }

    @Test
    void shouldRejectFakeImage() throws Exception {

        Long id = createProduct();

        MockMultipartFile file = new MockMultipartFile(
                "file",
                "fake.png",
                "image/png",
                "Invalid image content".getBytes()
        );

        mockMvc.perform(
                        multipart("/api/products/{id}/image", id)
                                .file(file)
                                .requestAttr("actor", actor)
                )
                .andExpect(status().isBadRequest());
    }
}
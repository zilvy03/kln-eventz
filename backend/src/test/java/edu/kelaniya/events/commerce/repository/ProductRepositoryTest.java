package edu.kelaniya.events.commerce.repository;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import edu.kelaniya.events.commerce.entity.Product;
import jakarta.persistence.EntityManager;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ProductRepositoryTest {

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private EntityManager entityManager;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private String societyId;

    @BeforeEach
    void setUp() {

        String databaseName = jdbcTemplate.queryForObject(
                "SELECT current_database()",
                String.class
        );

        assertEquals("kelaniya_events_test", databaseName);

        societyId = "TEST-" + UUID.randomUUID();
    }

    private Product createProduct(
            boolean published,
            boolean deleted,
            int days) {

        Product product = new Product();

        product.setSocietyId(societyId);
        product.setName("Test Product");
        product.setDescription("Testing PostgreSQL");
        product.setPrice(new BigDecimal("1500.00"));
        product.setStockQuantity(100);
        product.setPublished(published);
        product.setDeleted(deleted);

        product.setSaleEndDate(
                OffsetDateTime.now().plusDays(days)
        );

        return productRepository.saveAndFlush(product);
    }

    @Test
    void shouldSaveProduct() {

        Product product = createProduct(true, false, 30);

        assertNotNull(product.getId());
        assertNotNull(product.getCreatedAt());
        assertNotNull(product.getUpdatedAt());

        entityManager.clear();

        Product saved = productRepository
                .findById(product.getId())
                .orElseThrow();

        assertEquals("Test Product", saved.getName());

        assertEquals(
                new BigDecimal("1500.00"),
                saved.getPrice()
        );
    }

    @Test
    void shouldFindOnlyAvailableProducts() {

        Product available =
                createProduct(true, false, 30);

        createProduct(false, false, 30);
        createProduct(true, true, 30);
        createProduct(true, false, -1);

        entityManager.clear();

        List<Product> products = productRepository
                .findByPublishedTrueAndDeletedFalseAndSaleEndDateAfter(
                        OffsetDateTime.now())
                .stream()
                .filter(p -> societyId.equals(p.getSocietyId()))
                .toList();

        assertEquals(1, products.size());

        assertEquals(
                available.getId(),
                products.get(0).getId()
        );
    }

    @Test
    void shouldFindSocietyProducts() {

        createProduct(true, false, 30);
        createProduct(false, false, 30);
        createProduct(true, false, -1);
        createProduct(true, true, 30);

        List<Product> products = productRepository
                .findBySocietyIdAndDeletedFalse(societyId);

        assertEquals(3, products.size());
    }

    @Test
    void shouldExcludeDeletedProducts() {

        Product product =
                createProduct(true, true, 30);

        assertTrue(
                productRepository
                        .findByIdAndDeletedFalse(product.getId())
                        .isEmpty()
        );
    }

    @Test
    void shouldUpdateProduct() {

        Product product =
                createProduct(true, false, 30);

        product.setName("Updated Product");
        product.setStockQuantity(75);

        productRepository.saveAndFlush(product);

        entityManager.clear();

        Product updated = productRepository
                .findById(product.getId())
                .orElseThrow();

        assertEquals("Updated Product", updated.getName());
        assertEquals(75, updated.getStockQuantity());
    }

    @Test
    void shouldPersistSoftDelete() {

        Product product =
                createProduct(true, false, 30);

        product.setDeleted(true);
        product.setPublished(false);

        productRepository.saveAndFlush(product);

        entityManager.clear();

        assertTrue(
                productRepository
                        .findByIdAndDeletedFalse(product.getId())
                        .isEmpty()
        );

        assertTrue(
                productRepository
                        .findById(product.getId())
                        .isPresent()
        );
    }
}
package edu.kelaniya.events.commerce.service;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.springframework.web.server.ResponseStatusException;

import edu.kelaniya.events.commerce.dto.ExtendSaleRequest;
import edu.kelaniya.events.commerce.dto.ProductRequest;
import edu.kelaniya.events.commerce.dto.ProductResponse;
import edu.kelaniya.events.commerce.entity.Product;
import edu.kelaniya.events.commerce.repository.ProductRepository;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProductServiceTest {

    @Mock
    private ProductRepository productRepository;

    @Mock
    private ProductApprovalService approvalService;

    @InjectMocks
    private ProductService productService;

    private Product product;
    private ProductRequest request;

    @BeforeEach
    void setUp() {

        product = new Product();

        product.setSocietyId("SOC001");
        product.setName("University T-Shirt");
        product.setDescription("Official merchandise");
        product.setPrice(new BigDecimal("1500.00"));
        product.setStockQuantity(100);
        product.setPublished(true);
        product.setDeleted(false);
        product.setSaleEndDate(
                OffsetDateTime.now().plusDays(30)
        );

        request = new ProductRequest(
                "University Hoodie",
                "Official hoodie",
                new BigDecimal("3500.00"),
                50,
                null,
                OffsetDateTime.now().plusDays(60)
        );
    }

    @Test
    void shouldCreateUnpublishedProduct() {

        when(productRepository.save(any(Product.class)))
                .thenAnswer(invocation ->
                        invocation.getArgument(0));

        ProductResponse result =
                productService.createProduct(request, "SOC001");

        assertEquals("University Hoodie", result.name());
        assertEquals("SOC001", result.societyId());
        assertFalse(result.published());

        verify(productRepository).save(any(Product.class));
    }

    @Test
    void shouldGetAvailableProducts() {

        when(productRepository
                .findByPublishedTrueAndDeletedFalseAndSaleEndDateAfter(
                        any(OffsetDateTime.class)))
                .thenReturn(List.of(product));

        List<ProductResponse> result =
                productService.getAvailableProducts();

        assertEquals(1, result.size());
        assertEquals("University T-Shirt", result.get(0).name());
    }

    @Test
    void shouldGetProductById() {

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        ProductResponse result =
                productService.getProductById(1L);

        assertEquals("University T-Shirt", result.name());
    }

    @Test
    void shouldRejectExpiredProduct() {

        product.setSaleEndDate(
                OffsetDateTime.now().minusDays(1)
        );

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> productService.getProductById(1L)
                );

        assertEquals(404, exception.getStatusCode().value());
    }

    @Test
    void shouldRejectUnpublishedProduct() {

        product.setPublished(false);

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> productService.getProductById(1L)
                );

        assertEquals(404, exception.getStatusCode().value());
    }

    @Test
    void shouldUpdateProduct() {

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        when(productRepository.save(product))
                .thenReturn(product);

        ProductResponse result =
                productService.updateProduct(
                        1L,
                        request,
                        "SOC001"
                );

        assertEquals("University Hoodie", result.name());
        assertEquals(50, result.stockQuantity());

        verify(productRepository).save(product);
    }

    @Test
    void shouldRejectAnotherSocietyUpdate() {

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> productService.updateProduct(
                                1L,
                                request,
                                "SOC002"
                        )
                );

        assertEquals(403, exception.getStatusCode().value());

        verify(productRepository, never()).save(any());
    }

    @Test
    void shouldSoftDeleteProduct() {

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        productService.deleteProduct(1L, "SOC001");

        assertTrue(product.isDeleted());
        assertFalse(product.isPublished());

        verify(productRepository).save(product);
    }

    @Test
    void shouldPublishApprovedProduct() {

        product.setPublished(false);

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        when(approvalService.isApproved(1L))
                .thenReturn(true);

        when(productRepository.save(product))
                .thenReturn(product);

        ProductResponse result =
                productService.updatePublishStatus(
                        1L,
                        true,
                        "SOC001"
                );

        assertTrue(result.published());
    }

    @Test
    void shouldRejectUnapprovedProduct() {

        product.setPublished(false);

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        when(approvalService.isApproved(1L))
                .thenReturn(false);

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> productService.updatePublishStatus(
                                1L,
                                true,
                                "SOC001"
                        )
                );

        assertEquals(403, exception.getStatusCode().value());

        verify(productRepository, never()).save(any());
    }

    @Test
    void shouldUnpublishProduct() {

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        when(productRepository.save(product))
                .thenReturn(product);

        ProductResponse result =
                productService.updatePublishStatus(
                        1L,
                        false,
                        "SOC001"
                );

        assertFalse(result.published());
    }

    @Test
    void shouldExtendSaleEndDate() {

        OffsetDateTime newDate =
                OffsetDateTime.now().plusDays(90);

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        when(productRepository.save(product))
                .thenReturn(product);

        ProductResponse result =
                productService.extendSaleEndDate(
                        1L,
                        new ExtendSaleRequest(newDate),
                        "SOC001"
                );

        assertEquals(newDate, result.saleEndDate());
    }

    @Test
    void shouldRejectEarlierSaleEndDate() {

        when(productRepository.findByIdAndDeletedFalse(1L))
                .thenReturn(Optional.of(product));

        ExtendSaleRequest earlierDate =
                new ExtendSaleRequest(
                        OffsetDateTime.now().plusDays(5)
                );

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> productService.extendSaleEndDate(
                                1L,
                                earlierDate,
                                "SOC001"
                        )
                );

        assertEquals(400, exception.getStatusCode().value());
    }

    @Test
    void shouldGetSocietyProducts() {

        when(productRepository
                .findBySocietyIdAndDeletedFalse("SOC001"))
                .thenReturn(List.of(product));

        List<ProductResponse> result =
                productService.getSocietyProducts("SOC001");

        assertEquals(1, result.size());
        assertEquals("SOC001", result.get(0).societyId());
    }

    @Test
    void shouldRejectMissingProduct() {

        when(productRepository.findByIdAndDeletedFalse(999L))
                .thenReturn(Optional.empty());

        ResponseStatusException exception =
                assertThrows(
                        ResponseStatusException.class,
                        () -> productService.getProductById(999L)
                );

        assertEquals(404, exception.getStatusCode().value());
    }
}
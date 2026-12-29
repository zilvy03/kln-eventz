package edu.kelaniya.events.commerce.service;

import java.time.OffsetDateTime;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import edu.kelaniya.events.commerce.dto.ExtendSaleRequest;
import edu.kelaniya.events.commerce.dto.ProductRequest;
import edu.kelaniya.events.commerce.dto.ProductResponse;
import edu.kelaniya.events.commerce.entity.Product;
import edu.kelaniya.events.commerce.repository.ProductRepository;

@Service
@Transactional
public class ProductService {

    private final ProductRepository productRepository;
    private final ProductApprovalService approvalService;

    // Constructor injection
    public ProductService(
            ProductRepository productRepository,
            ProductApprovalService approvalService) {

        this.productRepository = productRepository;
        this.approvalService = approvalService;
    }

    // Create a new product
    public ProductResponse createProduct(
            ProductRequest request,
            String societyId) {

        Product product = new Product();

        product.setSocietyId(societyId);
        product.setName(request.name());
        product.setDescription(request.description());
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(request.imageUrl());
        product.setSaleEndDate(request.saleEndDate());
        product.setPublished(false);
        product.setDeleted(false);

        return mapToResponse(productRepository.save(product));
    }

    // Get published, unexpired and non-deleted products
    @Transactional(readOnly = true)
    public List<ProductResponse> getAvailableProducts() {

        return productRepository
                .findByPublishedTrueAndDeletedFalseAndSaleEndDateAfter(
                        OffsetDateTime.now())
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // Get products belonging to a society
    @Transactional(readOnly = true)
    public List<ProductResponse> getSocietyProducts(
            String societyId) {

        return productRepository
                .findBySocietyIdAndDeletedFalse(societyId)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    // Get available product by ID
    @Transactional(readOnly = true)
    public ProductResponse getProductById(Long id) {

        Product product = productRepository
                .findByIdAndDeletedFalse(id)
                .filter(Product::isPublished)
                .filter(p -> p.getSaleEndDate()
                        .isAfter(OffsetDateTime.now()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not found"
                ));

        return mapToResponse(product);
    }

    // Update an existing product
    public ProductResponse updateProduct(
            Long id,
            ProductRequest request,
            String societyId) {

        Product product = getOwnedProduct(id, societyId);

        product.setName(request.name());
        product.setDescription(request.description());
        product.setPrice(request.price());
        product.setStockQuantity(request.stockQuantity());
        product.setImageUrl(request.imageUrl());
        product.setSaleEndDate(request.saleEndDate());

        return mapToResponse(productRepository.save(product));
    }

    // Soft delete a product
    public void deleteProduct(
            Long id,
            String societyId) {

        Product product = getOwnedProduct(id, societyId);

        product.setDeleted(true);
        product.setPublished(false);

        productRepository.save(product);
    }

    // Publish or unpublish a product
    public ProductResponse updatePublishStatus(
            Long id,
            boolean published,
            String societyId) {

        Product product = getOwnedProduct(id, societyId);

        if (published) {

            // Verify approval
            if (!approvalService.isApproved(id)) {

                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Product approval is required"
                );
            }

            // Verify sale end date
            if (!product.getSaleEndDate()
                    .isAfter(OffsetDateTime.now())) {

                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Sale end date has expired"
                );
            }
        }

        product.setPublished(published);

        return mapToResponse(productRepository.save(product));
    }

    // Extend product sale end date
    public ProductResponse extendSaleEndDate(
            Long id,
            ExtendSaleRequest request,
            String societyId) {

        Product product = getOwnedProduct(id, societyId);

        OffsetDateTime newEndDate = request.saleEndDate();

        // Check whether the new date is in the future
        if (newEndDate == null
                || !newEndDate.isAfter(OffsetDateTime.now())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Sale end date must be in the future"
            );
        }

        // Check whether the new date extends the current date
        if (!newEndDate.isAfter(product.getSaleEndDate())) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "New sale end date must be later than the current end date"
            );
        }

        product.setSaleEndDate(newEndDate);

        return mapToResponse(productRepository.save(product));
    }

    // Find product and verify society ownership
    private Product getOwnedProduct(
            Long id,
            String societyId) {

        Product product = productRepository
                .findByIdAndDeletedFalse(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not found"
                ));

        if (!product.getSocietyId().equals(societyId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You do not have permission to manage this product"
            );
        }

        return product;
    }

    // Convert Product entity to ProductResponse DTO
    private ProductResponse mapToResponse(Product product) {

        return new ProductResponse(
                product.getId(),
                product.getSocietyId(),
                product.getName(),
                product.getDescription(),
                product.getPrice(),
                product.getStockQuantity(),
                product.getImageUrl(),
                product.getSaleEndDate(),
                product.isPublished(),
                product.getCreatedAt(),
                product.getUpdatedAt()
        );
    }
}
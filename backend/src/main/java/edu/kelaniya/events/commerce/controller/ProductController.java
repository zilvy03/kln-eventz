package edu.kelaniya.events.commerce.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import edu.kelaniya.events.commerce.dto.ExtendSaleRequest;
import edu.kelaniya.events.commerce.dto.ProductRequest;
import edu.kelaniya.events.commerce.dto.ProductResponse;
import edu.kelaniya.events.commerce.service.ProductService;
import edu.kelaniya.events.operations.controller.OperationsController.Actor;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;

    // Constructor injection
    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    // Get all available products for the public shop
    @GetMapping
    public List<ProductResponse> getAvailableProducts() {

        return productService.getAvailableProducts();
    }

    // Get products belonging to the authenticated society
    @GetMapping("/society")
    public List<ProductResponse> getSocietyProducts(

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        return productService.getSocietyProducts(
                getSocietyId(actor)
        );
    }

    // Get public product details by ID
    @GetMapping("/{id}")
    public ProductResponse getProductById(
            @PathVariable Long id) {

        return productService.getProductById(id);
    }

    // Create a new product
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProductResponse createProduct(

            @Valid @RequestBody ProductRequest request,

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        return productService.createProduct(
                request,
                getSocietyId(actor)
        );
    }

    // Update an existing product
    @PutMapping("/{id}")
    public ProductResponse updateProduct(

            @PathVariable Long id,

            @Valid @RequestBody ProductRequest request,

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        return productService.updateProduct(
                id,
                request,
                getSocietyId(actor)
        );
    }

    // Soft delete a product
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProduct(

            @PathVariable Long id,

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        productService.deleteProduct(
                id,
                getSocietyId(actor)
        );
    }

    // Publish or unpublish a product
    @PatchMapping("/{id}/publish")
    public ProductResponse updatePublishStatus(

            @PathVariable Long id,

            @RequestParam boolean published,

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        return productService.updatePublishStatus(
                id,
                published,
                getSocietyId(actor)
        );
    }

    // Extend product sale end date
    @PatchMapping("/{id}/extend")
    public ProductResponse extendSaleEndDate(

            @PathVariable Long id,

            @Valid @RequestBody ExtendSaleRequest request,

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        return productService.extendSaleEndDate(
                id,
                request,
                getSocietyId(actor)
        );
    }

    // Verify authentication and get society ID
    private String getSocietyId(Actor actor) {

        if (actor == null) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        return actor.representative();
    }
}
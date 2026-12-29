package edu.kelaniya.events.commerce.controller;

import java.util.Map;

import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestAttribute;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import edu.kelaniya.events.commerce.entity.ProductImage;
import edu.kelaniya.events.commerce.service.ProductImageService;
import edu.kelaniya.events.operations.controller.OperationsController.Actor;

@RestController
@RequestMapping("/api/products")
public class ProductImageController {

    private final ProductImageService imageService;

    public ProductImageController(
            ProductImageService imageService) {

        this.imageService = imageService;
    }

    // Upload or replace a product image
    @PostMapping(
            value = "/{id}/image",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    public Map<String, String> uploadImage(

            @PathVariable Long id,

            @RequestParam("file") MultipartFile file,

            @RequestAttribute(
                    value = "actor",
                    required = false
            ) Actor actor) {

        if (actor == null) {

            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        String imageUrl = imageService.uploadImage(
                id,
                actor.representative(),
                file
        );

        return Map.of("imageUrl", imageUrl);
    }

    // Get product image
    @GetMapping("/{id}/image")
    public ResponseEntity<byte[]> getImage(
            @PathVariable Long id) {

        ProductImage image = imageService.getImage(id);

        return ResponseEntity.ok()
                .contentType(
                    MediaType.parseMediaType(
                        image.getContentType()
                    )
                )
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(image.getImageData());
    }
}
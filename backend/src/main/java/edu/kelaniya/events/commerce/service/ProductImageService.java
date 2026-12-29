package edu.kelaniya.events.commerce.service;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Iterator;
import java.util.Locale;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import edu.kelaniya.events.commerce.entity.Product;
import edu.kelaniya.events.commerce.entity.ProductImage;
import edu.kelaniya.events.commerce.repository.ProductImageRepository;
import edu.kelaniya.events.commerce.repository.ProductRepository;

@Service
@Transactional
public class ProductImageService {

    private static final long MAX_SIZE = 5L * 1024 * 1024;
    private static final int MAX_DIMENSION = 4096;

    private final ProductRepository productRepository;
    private final ProductImageRepository imageRepository;

    public ProductImageService(
            ProductRepository productRepository,
            ProductImageRepository imageRepository) {

        this.productRepository = productRepository;
        this.imageRepository = imageRepository;
    }

    // Upload or replace a product image
    public String uploadImage(
            Long productId,
            String societyId,
            MultipartFile file) {

        Product product = productRepository
                .findByIdAndDeletedFalse(productId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not found"
                ));

        if (!product.getSocietyId().equals(societyId)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You cannot change this product image"
            );
        }

        if (file == null || file.isEmpty()) {

            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Image is required"
            );
        }

        if (file.getSize() > MAX_SIZE) {

            throw new ResponseStatusException(
                    HttpStatus.PAYLOAD_TOO_LARGE,
                    "Image must be smaller than 5 MB"
            );
        }

        ValidatedImage validated = validateImage(file);

        ProductImage image = imageRepository
                .findById(productId)
                .orElseGet(ProductImage::new);

        image.setProductId(productId);
        image.setContentType(validated.contentType());
        image.setImageData(validated.data());
        image.setUploadedAt(OffsetDateTime.now());

        imageRepository.save(image);

        String imageUrl = "/api/products/"
                + productId + "/image";

        product.setImageUrl(imageUrl);

        productRepository.save(product);

        return imageUrl;
    }

    // Retrieve a public product image
    @Transactional(readOnly = true)
    public ProductImage getImage(Long productId) {

        productRepository
                .findByIdAndDeletedFalse(productId)
                .filter(Product::isPublished)
                .filter(product -> product.getSaleEndDate()
                        .isAfter(OffsetDateTime.now()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Product not available"
                ));

        return imageRepository.findById(productId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Image not found"
                ));
    }

    // Validate actual image content
    private ValidatedImage validateImage(MultipartFile file) {

        try (
            ByteArrayInputStream input =
                    new ByteArrayInputStream(file.getBytes());

            ImageInputStream stream =
                    ImageIO.createImageInputStream(input);

            ByteArrayOutputStream output =
                    new ByteArrayOutputStream()
        ) {

            if (stream == null) {
                throw invalidImage();
            }

            Iterator<ImageReader> readers =
                    ImageIO.getImageReaders(stream);

            if (!readers.hasNext()) {
                throw invalidImage();
            }

            ImageReader reader = readers.next();

            try {

                reader.setInput(stream);

                String format = reader.getFormatName()
                        .toLowerCase(Locale.ROOT);

                if (!format.equals("jpeg")
                        && !format.equals("jpg")
                        && !format.equals("png")) {

                    throw invalidImage();
                }

                int width = reader.getWidth(0);
                int height = reader.getHeight(0);

                if (width <= 0 || height <= 0
                        || width > MAX_DIMENSION
                        || height > MAX_DIMENSION) {

                    throw new ResponseStatusException(
                            HttpStatus.BAD_REQUEST,
                            "Maximum image dimensions are 4096 x 4096"
                    );
                }

                BufferedImage image = reader.read(0);

                String outputFormat = format.equals("png")
                        ? "png"
                        : "jpeg";

                if (!ImageIO.write(image, outputFormat, output)) {
                    throw invalidImage();
                }

                if (output.size() > MAX_SIZE) {

                    throw new ResponseStatusException(
                            HttpStatus.PAYLOAD_TOO_LARGE,
                            "Processed image exceeds 5 MB"
                    );
                }

                return new ValidatedImage(
                        "image/" + outputFormat,
                        output.toByteArray()
                );

            } finally {
                reader.dispose();
            }

        } catch (IOException | IllegalArgumentException exception) {

            throw invalidImage();
        }
    }

    private ResponseStatusException invalidImage() {

        return new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Only valid JPEG and PNG images are supported"
        );
    }

    private record ValidatedImage(
            String contentType,
            byte[] data
    ) {}
}
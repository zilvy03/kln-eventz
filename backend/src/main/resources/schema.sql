-- Demo workspace

CREATE TABLE IF NOT EXISTS demo_workspaces (
    workspace_key VARCHAR(64) PRIMARY KEY,
    revision BIGINT NOT NULL CHECK (revision > 0),
    snapshot TEXT NOT NULL
);


-- Merchandise products

CREATE TABLE IF NOT EXISTS products (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    society_id VARCHAR(64) NOT NULL,

    name VARCHAR(200) NOT NULL,

    description TEXT,

    price NUMERIC(12,2) NOT NULL
        CHECK (price >= 0),

    stock_quantity INTEGER NOT NULL
        CHECK (stock_quantity >= 0),

    image_url TEXT,

    sale_end_date TIMESTAMP WITH TIME ZONE NOT NULL,

    is_published BOOLEAN NOT NULL DEFAULT FALSE,

    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMP WITH TIME ZONE
        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    updated_at TIMESTAMP WITH TIME ZONE
        NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- Support existing product tables

ALTER TABLE products
ADD COLUMN IF NOT EXISTS is_deleted
BOOLEAN NOT NULL DEFAULT FALSE;


-- Campus operations

CREATE TABLE IF NOT EXISTS campus_operations (
    id VARCHAR(100) PRIMARY KEY,
    revision BIGINT NOT NULL DEFAULT 0,
    snapshot TEXT NOT NULL
);


-- Product images

CREATE TABLE IF NOT EXISTS product_images (
    product_id BIGINT PRIMARY KEY,

    content_type VARCHAR(50) NOT NULL,

    image_data BYTEA NOT NULL,

    uploaded_at TIMESTAMP WITH TIME ZONE
        NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_product_image
        FOREIGN KEY (product_id)
        REFERENCES products(id)
        ON DELETE CASCADE,

    CONSTRAINT valid_product_image_type
        CHECK (content_type IN ('image/jpeg', 'image/png')),

    CONSTRAINT valid_product_image_size
        CHECK (octet_length(image_data) BETWEEN 1 AND 5242880)
);
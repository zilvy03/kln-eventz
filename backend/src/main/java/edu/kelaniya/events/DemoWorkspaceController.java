package edu.kelaniya.events;

import com.mongodb.ErrorCategory;
import com.mongodb.MongoWriteException;
import com.mongodb.MongoException;
import com.mongodb.client.MongoCollection;
import jakarta.servlet.http.HttpServletRequest;
import org.bson.Document;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

import static com.mongodb.client.model.Filters.and;
import static com.mongodb.client.model.Filters.eq;
import static com.mongodb.client.model.Updates.combine;
import static com.mongodb.client.model.Updates.set;

@RestController
@RequestMapping("/api/demo/workspace")
class DemoWorkspaceController {
    private static final String WORKSPACE = "X-Demo-Workspace";
    private static final String REVISION = "X-Demo-Revision";
    private static final int MAX_BYTES = 12 * 1024 * 1024;
    private static final Pattern WORKSPACE_KEY = Pattern.compile("[0-9a-f]{64}");

    private final MongoTemplate mongo;

    DemoWorkspaceController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<String> read(@RequestHeader(WORKSPACE) String workspace) {
        checkKey(workspace);
        var record = collection().find(eq("_id", workspace)).first();
        if (record == null) return ResponseEntity.notFound().build();

        return ResponseEntity.ok().header(REVISION, Long.toString(record.getLong("revision")))
            .header("Cache-Control", "no-store").body(record.getString("snapshot"));
    }

    @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Void> write(@RequestHeader(WORKSPACE) String workspace,
                               @RequestHeader(REVISION) long revision,
                               HttpServletRequest request) throws IOException {
        checkKey(workspace);
        if (revision < 0) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        if (request.getContentLengthLong() > MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        }
        byte[] body = request.getInputStream().readNBytes(MAX_BYTES + 1);
        if (body.length > MAX_BYTES) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        String snapshot = new String(body, StandardCharsets.UTF_8);
        checkSnapshot(snapshot);
        long next = revision + 1;
        try {
            if (revision == 0) {
                collection().insertOne(new Document("_id", workspace).append("revision", next).append("snapshot", snapshot));
            } else {
                var match = and(eq("_id", workspace), eq("revision", revision));
                if (collection().updateOne(match, combine(set("revision", next), set("snapshot", snapshot))).getMatchedCount() == 0) {
                    return ResponseEntity.status(HttpStatus.CONFLICT).build();
                }
            }
        } catch (MongoWriteException failure) {
            if (failure.getError().getCategory() != ErrorCategory.DUPLICATE_KEY) throw failure;
            return ResponseEntity.status(HttpStatus.CONFLICT).build();
        }
        return ResponseEntity.noContent().header(REVISION, Long.toString(next)).build();
    }

    @ExceptionHandler(MongoException.class)
    ResponseEntity<Void> databaseUnavailable() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
    }

    private MongoCollection<Document> collection() {
        return mongo.getCollection("demo_workspaces");
    }

    private static void checkKey(String key) {
        if (!WORKSPACE_KEY.matcher(key).matches()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    private static void checkSnapshot(String snapshot) {
        try {
            Document state = Document.parse(snapshot);
            if (!(state.get("v") instanceof Number) || !(state.get("users") instanceof java.util.List<?>) ||
                !(state.get("requests") instanceof java.util.List<?>) || !(state.get("events") instanceof java.util.List<?>)) {
                throw new IllegalArgumentException("Invalid demo snapshot");
            }
        } catch (RuntimeException invalid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }
}

package edu.kelaniya.events;

import tools.jackson.databind.json.JsonMapper;
import org.springframework.dao.DataAccessException;
import org.springframework.transaction.TransactionException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;


@RestController
@RequestMapping("/api/demo/workspace")
class DemoWorkspaceController {
    private static final String WORKSPACE = "X-Demo-Workspace";
    private static final String REVISION = "X-Demo-Revision";
    private static final int MAX_BYTES = 12 * 1024 * 1024;
    private static final Pattern WORKSPACE_KEY = Pattern.compile("[0-9a-f]{64}");

    private final DemoWorkspaceRepository repository;
    private final JsonMapper mapper;

    DemoWorkspaceController(DemoWorkspaceRepository repository, JsonMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<String> read(@RequestHeader(WORKSPACE) String workspace) {
        checkKey(workspace);
        var record = repository.findById(workspace).orElse(null);
        if (record == null) return ResponseEntity.notFound().build();

        return ResponseEntity.ok().header(REVISION, Long.toString(record.revision()))
            .header("Cache-Control", "no-store").body(record.snapshot());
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
        int written = revision == 0
            ? repository.createWorkspace(workspace, snapshot)
            : repository.updateWorkspace(workspace, revision, snapshot);
        if (written == 0) return ResponseEntity.status(HttpStatus.CONFLICT).build();
        return ResponseEntity.noContent().header(REVISION, Long.toString(next)).build();
    }

    @ExceptionHandler({DataAccessException.class, TransactionException.class})
    ResponseEntity<Void> databaseUnavailable() {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
    }

    private static void checkKey(String key) {
        if (!WORKSPACE_KEY.matcher(key).matches()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    private void checkSnapshot(String snapshot) {
        try {
            var state = mapper.readTree(snapshot);
            if (!state.path("v").isNumber() || !state.path("users").isArray() ||
                !state.path("requests").isArray() || !state.path("events").isArray()) {
                throw new IllegalArgumentException("Invalid demo snapshot");
            }
        } catch (RuntimeException invalid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
    }
}

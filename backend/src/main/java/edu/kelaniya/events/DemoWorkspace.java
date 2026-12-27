package edu.kelaniya.events;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "demo_workspaces")
class DemoWorkspace {
    @Id
    @Column(name = "workspace_key", length = 64)
    private String workspaceKey;

    @Column(nullable = false)
    private long revision;

    // Preserve the original JSON exactly, including embedded attachments.
    @Column(nullable = false, columnDefinition = "text")
    private String snapshot;

    protected DemoWorkspace() {}

    long revision() { return revision; }
    String snapshot() { return snapshot; }
}

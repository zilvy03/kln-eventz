package edu.kelaniya.events;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

interface DemoWorkspaceRepository extends JpaRepository<DemoWorkspace, String> {
    @Transactional
    @Modifying
    @Query(value = """
        INSERT INTO demo_workspaces (workspace_key, revision, snapshot)
        VALUES (?1, 1, ?2) ON CONFLICT (workspace_key) DO NOTHING
        """, nativeQuery = true)
    int createWorkspace(String key, String snapshot);

    @Transactional
    @Modifying
    @Query("""
        UPDATE DemoWorkspace w SET w.snapshot = ?3, w.revision = w.revision + 1
        WHERE w.workspaceKey = ?1 AND w.revision = ?2
        """)
    int updateWorkspace(String key, long expectedRevision, String snapshot);
}

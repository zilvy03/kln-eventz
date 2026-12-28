package edu.kelaniya.events.operations;

import com.mongodb.client.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.repository.support.MongoRepositoryFactory;
import static org.junit.jupiter.api.Assertions.*;

@EnabledIfEnvironmentVariable(named="KLN_TEST_PORT", matches="[0-9]+")
class MongoOperationsTest extends OperationsTest {
    private MongoClient client;
    private MongoTemplate template;

    @Override OperationsStore repository() {
        client = MongoClients.create("mongodb://127.0.0.1:" + System.getenv("KLN_TEST_PORT"));
        template = new MongoTemplate(client,"kln_test_" + java.util.UUID.randomUUID());
        return new MongoRepositoryFactory(template).getRepository(OperationsStore.class);
    }

    @AfterEach void cleanup() {
        template.getDb().drop();
        client.close();
    }

    @Test void staleWriteIsRejected() {
        Campus stale = service.read();
        service.submit("r",event("a",9,true));
        assertThrows(OptimisticLockingFailureException.class, () -> template.save(stale));
    }
}

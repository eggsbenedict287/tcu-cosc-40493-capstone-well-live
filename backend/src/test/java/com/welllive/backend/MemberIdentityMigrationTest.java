package com.welllive.backend;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;

import java.sql.DriverManager;
import java.util.HashSet;
import java.util.UUID;
import static org.assertj.core.api.Assertions.assertThat;

class MemberIdentityMigrationTest {
    @Test void upgradesExistingMembersAndKeepsAssessmentOwnership() throws Exception {
        String url = "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL";
        try (var connection = DriverManager.getConnection(url, "sa", "");
             var sql = connection.createStatement()) {
            Flyway.configure().dataSource(url, "sa", "").target("3").load().migrate();
            UUID owner = UUID.randomUUID();
            for (UUID id : new UUID[]{owner, UUID.randomUUID()}) {
                sql.execute("INSERT INTO members(id,email,password_hash,age_eligibility_confirmed_at,"
                        + "terms_accepted_at,terms_version,created_at) VALUES ('" + id + "','" + id
                        + "@example.test','fixture',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,'v1',CURRENT_TIMESTAMP)");
            }
            sql.execute("INSERT INTO assessments(member_id,form_version,submission_id,encrypted_answers,completed_at) "
                    + "VALUES ('" + owner + "',1,random_uuid(),X'00',CURRENT_TIMESTAMP)");
            Flyway.configure().dataSource(url, "sa", "").load().migrate();
            var handles = new HashSet<UUID>();
            try (var rows = sql.executeQuery("SELECT * FROM members")) {
                while (rows.next()) {
                    assertThat(rows.getString("display_mode")).isEqualTo("ANONYMOUS");
                    assertThat(rows.getString("display_name")).isNull();
                    assertThat(rows.getString("username")).isNull();
                    UUID handle = rows.getObject("anonymous_handle", UUID.class);
                    assertThat(handle).isNotNull().isNotEqualTo(rows.getObject("id", UUID.class));
                    handles.add(handle);
                }
            }
            assertThat(handles).hasSize(2);
            try (var rows = sql.executeQuery("SELECT member_id FROM assessments")) {
                assertThat(rows.next()).isTrue();
                assertThat(rows.getObject(1, UUID.class)).isEqualTo(owner);
            }
        }
    }
}

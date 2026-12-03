package com.example.defusion_bcp.controller;

import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.AuthenticationServiceException;
import javax.net.ssl.SSLHandshakeException;
import java.net.ConnectException;
import static org.assertj.core.api.Assertions.assertThat;

class SapLoginErrorTests {
    private final ApiExceptionHandler handler = new ApiExceptionHandler();

    @Test void certificateFailureHasSpecificCodeWithoutLeakingInternalDetails() {
        var error = handler.sapUnavailable(new AuthenticationServiceException("internal endpoint",
            new RuntimeException(new SSLHandshakeException("sensitive diagnostics"))));
        assertThat(error.code()).isEqualTo("SAP_TLS_ERROR");
        assertThat(error.message()).doesNotContain("internal endpoint", "sensitive diagnostics");
    }

    @Test void connectionFailureKeepsUnavailableCode() {
        var error = handler.sapUnavailable(new AuthenticationServiceException("connection failed", new ConnectException()));
        assertThat(error.code()).isEqualTo("SAP_UNAVAILABLE");
    }
}

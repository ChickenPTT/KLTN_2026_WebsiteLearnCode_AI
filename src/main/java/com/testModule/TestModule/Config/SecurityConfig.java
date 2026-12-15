package com.testModule.TestModule.Config;

import com.testModule.TestModule.Repository.UserRepository;
import com.testModule.TestModule.Security.JwtAuthFilter;
import com.testModule.TestModule.Security.JwtTokenProvider;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtTokenProvider jwtTokenProvider,
            UserRepository userRepository) throws Exception {
        JwtAuthFilter jwtAuthFilter = new JwtAuthFilter(jwtTokenProvider, userRepository);

        http
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) ->
                                writeJson(response, HttpServletResponse.SC_UNAUTHORIZED, "Chưa đăng nhập."))
                        .accessDeniedHandler((request, response, accessDeniedException) ->
                                writeJson(response, HttpServletResponse.SC_FORBIDDEN, "Không có quyền thực hiện thao tác này."))
                )
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/error").permitAll()
                        .requestMatchers("/api/public/**").permitAll()
                        .requestMatchers("/api/auth/me", "/api/auth/me/**").authenticated()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/problems/drafts", "/api/problems/manage", "/api/problems/manage/*").hasAnyRole("ADMIN", "TEACHER")
                        .requestMatchers(HttpMethod.GET, "/api/problems", "/api/problems/**").permitAll()
                        .requestMatchers("/api/problems/*/publish", "/api/problems/*/unpublish", "/api/problems/*/verify").hasAnyRole("ADMIN", "TEACHER")
                        .requestMatchers(HttpMethod.POST, "/api/problems").hasAnyRole("ADMIN", "TEACHER")
                        .requestMatchers(HttpMethod.PUT, "/api/problems/*").hasAnyRole("ADMIN", "TEACHER")
                        .requestMatchers(HttpMethod.DELETE, "/api/problems/**").hasRole("ADMIN")
                        .requestMatchers("/api/template/**").hasAnyRole("ADMIN", "TEACHER")
                        .requestMatchers(HttpMethod.GET, "/api/admin/**").hasAnyRole("ADMIN", "TEACHER")
                        .requestMatchers("/api/admin/**").hasRole("ADMIN")
                        .requestMatchers("/api/run", "/api/submit", "/api/analyze", "/api/analyze/jobs", "/api/analyze/jobs/*", "/api/history/**").authenticated()
                        // Thi dau: khach xem duoc mua giai + bang xep hang; vao thi phai dang nhap
                        .requestMatchers(HttpMethod.GET, "/api/contest/current", "/api/contest/seasons", "/api/contest/seasons/*/leaderboard").permitAll()
                        .requestMatchers("/api/contest/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/flashcard/decks/mine").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/flashcard/decks", "/api/flashcard/decks/**").permitAll()
                        // Chức năng quản trị flashcard: chỉ ADMIN/TEACHER
                        .requestMatchers("/api/flashcard/decks/admin/**", "/api/flashcard/decks/*/public").hasAnyRole("ADMIN", "TEACHER")
                        // User đã đăng nhập được tạo/sửa/xóa bộ thẻ của mình (kiểm tra chủ sở hữu trong controller)
                        .requestMatchers("/api/flashcard/decks", "/api/flashcard/decks/**").authenticated()
                        .requestMatchers("/api/flashcard/quiz/**").authenticated()
                        .anyRequest().authenticated()
                )
                .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    private static void writeJson(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}

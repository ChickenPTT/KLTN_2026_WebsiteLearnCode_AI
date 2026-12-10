package com.testModule.TestModule.Service;

import com.testModule.TestModule.Model.FlashcardDeck;
import com.testModule.TestModule.Repository.FlashcardDeckRepository;
import com.testModule.TestModule.Repository.FlashcardStudyProgressRepository;
import com.testModule.TestModule.Repository.FlashcardTermRepository;
import com.testModule.TestModule.dto.UpdateDeckRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class FlashcardServiceTest {

    @Mock
    private FlashcardDeckRepository deckRepository;
    @Mock
    private FlashcardTermRepository termRepository;
    @Mock
    private FlashcardStudyProgressRepository studyProgressRepository;

    @InjectMocks
    private FlashcardService service;

    @Test
    void updateDeckSavesTrimmedDescription() {
        FlashcardDeck deck = new FlashcardDeck();
        when(deckRepository.findById(7L)).thenReturn(Optional.of(deck));
        when(deckRepository.save(deck)).thenReturn(deck);

        service.updateDeck(7L, null, "  Mô tả mới  ");

        assertEquals("Mô tả mới", deck.getDescription());
    }

    @Test
    void updateDeckClearsDescriptionWhenBlankValueIsProvided() {
        FlashcardDeck deck = new FlashcardDeck();
        deck.setDescription("Mô tả cũ");
        when(deckRepository.findById(7L)).thenReturn(Optional.of(deck));
        when(deckRepository.save(deck)).thenReturn(deck);

        service.updateDeck(7L, null, "   ");

        assertNull(deck.getDescription());
    }

    @Test
    void bulkUpdateClearsDescriptionWhenBlankValueIsProvided() {
        FlashcardDeck deck = new FlashcardDeck();
        deck.setDescription("Mô tả cũ");
        when(deckRepository.findByIdWithTerms(7L)).thenReturn(deck);
        when(deckRepository.save(deck)).thenReturn(deck);
        UpdateDeckRequest request = new UpdateDeckRequest(null, "", null, null, null, null);

        service.updateDeckWithTerms(7L, request);

        assertNull(deck.getDescription());
        verify(deckRepository).save(deck);
    }
}
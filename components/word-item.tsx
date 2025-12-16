import { useAudioPlayer } from "expo-audio";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { memo, useCallback } from "react";
import { StyleSheet, TouchableOpacity, View } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { useThemeColor } from "@/hooks/use-theme-color";

interface WordItemProps {
  item: any;
}

function WordItemComponent({ item }: WordItemProps) {
  const router = useRouter();
  const audioPlayer = useAudioPlayer();
  const backgroundColor = useThemeColor(
    { light: "#e3e3e3", dark: "#e3e3e3" },
    "background"
  );

  const lemma = item.lemma || item.word || "N/A";
  const cefrLevel = item.meta?.cefr_level || "N/A";
  const pronunciations = item.pronunciations || [];
  const pronunciationAudio = pronunciations.map((pronunciation: any) => ({
    audio: pronunciation.audio,
    dialect: pronunciation.dialect,
  }));
  const images = item.images || [];
  const firstImage = images[0]?.url || null;

  const handlePress = useCallback(() => {
    router.push(`/word-details?id=${item.id}`);
  }, [router, item.id]);

  const playPronunciation = useCallback(
    async (audioUrl: string) => {
      try {
        if (audioUrl) {
          audioPlayer.replace(audioUrl);
          audioPlayer.play();
        }
      } catch (error) {
        console.error("Error playing audio:", error);
      }
    },
    [audioPlayer]
  );

  return (
    <TouchableOpacity
      style={[styles.wordItem, { backgroundColor }]}
      onPress={handlePress}
    >
      {firstImage && (
        <Image
          source={{ uri: firstImage }}
          style={styles.wordImage}
          contentFit="cover"
        />
      )}
      <View style={styles.wordContent}>
        <ThemedText type="defaultSemiBold" style={styles.wordLemma}>
          lemma:{lemma}
        </ThemedText>
        <ThemedText style={styles.wordCefr}>CEFR: {cefrLevel}</ThemedText>
        {pronunciationAudio.length > 0 && (
          <View style={styles.pronunciationContainer}>
            {pronunciationAudio.map((pronunciation: any, idx: number) => (
              <TouchableOpacity
                key={idx}
                style={styles.pronunciationButton}
                onPress={(e) => {
                  e.stopPropagation();
                  playPronunciation(pronunciation.audio);
                }}
                disabled={!pronunciation.audio}
              >
                <IconSymbol name="play.fill" size={16} color="#0a7ea4" />
                <ThemedText style={styles.wordPronunciation}>
                  {pronunciation.dialect || "Pronunciation"}
                </ThemedText>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

// Memoize the component to prevent unnecessary re-renders
export const WordItem = memo(WordItemComponent, (prevProps, nextProps) => {
  // Only re-render if the item ID or key data changes
  return (
    prevProps.item.id === nextProps.item.id &&
    prevProps.item.lemma === nextProps.item.lemma &&
    JSON.stringify(prevProps.item.pronunciations) ===
      JSON.stringify(nextProps.item.pronunciations) &&
    JSON.stringify(prevProps.item.images) ===
      JSON.stringify(nextProps.item.images)
  );
});

const styles = StyleSheet.create({
  wordItem: {
    flexDirection: "row",
    padding: 12,
    marginBottom: 8,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E0E0E0",
    minHeight: 80,
  },
  wordImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: "#E0E0E0",
  },
  wordContent: {
    flex: 1,
    justifyContent: "center",
  },
  wordLemma: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 4,
    color: "#666",
  },
  wordCefr: {
    fontSize: 14,
    color: "#666",
    marginBottom: 4,
  },
  wordPronunciation: {
    fontSize: 14,
    fontStyle: "italic",
    color: "#555",
    marginLeft: 4,
  },
  pronunciationContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 4,
  },
  pronunciationButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 4,
    backgroundColor: "#f0f0f0",
  },
});

import { getWordDetails } from "@/api/DictSearch";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet } from "react-native";

export default function WordDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [wordData, setWordData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    loadWordDetails();
  }, [id]);

  const loadWordDetails = async () => {
    if (!id) {
      setError("Word ID is required");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const result = await getWordDetails(id); // ID is already a string from the API
      setWordData(result.data);
      setIsOffline(result.isOffline);
    } catch (err: any) {
      setError(err?.message || "Failed to load word details");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <ThemedView style={styles.container}>
        <ActivityIndicator size="large" />
        <ThemedText>Loading word details...</ThemedText>
      </ThemedView>
    );
  }

  if (error || !wordData) {
    return (
      <ThemedView style={styles.container}>
        <ThemedText style={styles.errorText}>
          {error || "Word not found"}
        </ThemedText>
      </ThemedView>
    );
  }

  const lemma = wordData.lemma || wordData.word || "N/A";
  const pronunciations = wordData.pronunciations || [];
  const generalExample = wordData.wordExamples?.[0] || null;
  const senses = wordData.senses || [];
  const idioms = wordData.idioms || [];
  const images = wordData.images || [];
  const cefrLevel = wordData.cefr_level || "N/A";

  return (
    <ScrollView 
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
    >
      <ThemedView style={styles.content}>
        {isOffline && (
          <ThemedView style={styles.offlineBadge}>
            <ThemedText style={styles.offlineText}>Offline Data</ThemedText>
          </ThemedView>
        )}

        <ThemedText type="title" style={styles.lemma}>
          {lemma}
        </ThemedText>

        <ThemedText style={styles.cefrLevel}>CEFR Level: {cefrLevel}</ThemedText>

        {images.length > 0 && images[0].url && (
          <Image
            source={{ uri: images[0].url }}
            style={styles.image}
            resizeMode="contain"
          />
        )}

        {pronunciations.length > 0 && (
          <ThemedView style={styles.section}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Pronunciations
            </ThemedText>
            {pronunciations.map((pron: any, index: number) => (
              <ThemedText key={index} style={styles.pronunciation}>
                {pron.dialect || pron.audio || "N/A"}
              </ThemedText>
            ))}
          </ThemedView>
        )}

        {generalExample && (
          <ThemedView style={styles.section}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              General Example
            </ThemedText>
            <ThemedText style={styles.exampleText}>
              {generalExample.text || generalExample.example || "N/A"}
            </ThemedText>
          </ThemedView>
        )}

        {senses.length > 0 && (
          <ThemedView style={styles.section}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Senses
            </ThemedText>
            {senses.map((sense: any, index: number) => (
              <ThemedView key={index} style={styles.senseItem}>
                <ThemedText style={styles.pos}>
                  {sense.pos || "N/A"}
                </ThemedText>
                <ThemedText style={styles.definition}>
                  {sense.definition || "N/A"}
                </ThemedText>
                {sense.examples && sense.examples.length > 0 && (
                  <ThemedView style={styles.examplesContainer}>
                    {sense.examples.map((example: any, exIndex: number) => (
                      <ThemedText key={exIndex} style={styles.exampleText}>
                        • {example.text || example.example || "N/A"}
                      </ThemedText>
                    ))}
                  </ThemedView>
                )}
              </ThemedView>
            ))}
          </ThemedView>
        )}

        {idioms.length > 0 && (
          <ThemedView style={styles.section}>
            <ThemedText type="subtitle" style={styles.sectionTitle}>
              Idioms
            </ThemedText>
            {idioms.map((idiom: any, index: number) => (
              <ThemedView key={index} style={styles.idiomItem}>
                <ThemedText style={styles.idiomForm}>
                  {idiom.form || idiom.text || "N/A"}
                </ThemedText>
                {idiom.examples && idiom.examples.length > 0 && (
                  <ThemedView style={styles.examplesContainer}>
                    {idiom.examples.map((example: any, exIndex: number) => (
                      <ThemedText key={exIndex} style={styles.exampleText}>
                        • {example.text || example.example || "N/A"}
                      </ThemedText>
                    ))}
                  </ThemedView>
                )}
              </ThemedView>
            ))}
          </ThemedView>
        )}
      </ThemedView>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width:'100%'
  },
  contentContainer: {
    alignItems: "center",
    justifyContent: "center",
    width:'100%'

  },
  content: {
    padding: 16,
    gap: 16,
    width:'100%'

  },
  offlineBadge: {
    backgroundColor: "#FFA500",
    padding: 8,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  offlineText: {
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  lemma: {
    fontSize: 32,
    fontWeight: "bold",
    marginBottom: 8,
  },
  cefrLevel: {
    fontSize: 16,
    marginBottom: 16,
  },
  image: {
    width: "100%",
    height: 200,
    borderRadius: 8,
    marginBottom: 16,
  },
  section: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginBottom: 12,
  },
  pronunciation: {
    fontSize: 16,
    marginBottom: 8,
    fontStyle: "italic",
  },
  senseItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  pos: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#666",
    marginBottom: 4,
  },
  definition: {
    fontSize: 16,
    marginBottom: 8,
  },
  examplesContainer: {
    marginTop: 8,
    paddingLeft: 16,
  },
  exampleText: {
    fontSize: 14,
    marginBottom: 4,
    fontStyle: "italic",
    color: "#555",
  },
  idiomItem: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#E0E0E0",
  },
  idiomForm: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 8,
  },
  errorText: {
    color: "red",
    fontSize: 16,
  },
});



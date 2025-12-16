import { StyleSheet } from 'react-native';

import ParallaxScrollView from '@/components/parallax-scroll-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Collapsible } from '@/components/ui/collapsible';
import { IconSymbol } from '@/components/ui/icon-symbol';

export default function TabTwoScreen() {
  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: '#D0D0D0', dark: '#353636' }}
      headerImage={
        <IconSymbol
          size={310}
          color="#808080"
          name="book"
          style={styles.headerImage}
        />
      }>
      <ThemedView style={styles.titleContainer}>
        <ThemedText type="title" style={styles.title}>
          Lingano Dictionary Features
        </ThemedText>
      </ThemedView>
      
      <ThemedText style={styles.description}>
        A comprehensive offline-first dictionary application with advanced search capabilities and background processing.
      </ThemedText>

      <Collapsible title="🔍 Word Search Screen">
        <ThemedView style={styles.featureItem}>
          <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
            Search Functionality
          </ThemedText>
          <ThemedText style={styles.featureText}>
            • Input field for searching words{'\n'}
            • Calls GET /words API endpoint{'\n'}
            • Displays results in a list{'\n'}
            • Each item shows:{'\n'}
            {'  '}- Lemma (word){'\n'}
            {'  '}- CEFR level{'\n'}
            {'  '}- Pronunciation{'\n'}
            {'  '}- Small image if available{'\n'}
            • Tapping an item opens the details page
          </ThemedText>
        </ThemedView>
      </Collapsible>

      <Collapsible title="📖 Word Details Screen">
        <ThemedView style={styles.featureItem}>
          <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
            Comprehensive Word Information
          </ThemedText>
          <ThemedText style={styles.featureText}>
            Displays:{'\n'}
            • Lemma{'\n'}
            • Pronunciations{'\n'}
            • General example{'\n'}
            • Senses: POS, definition, examples{'\n'}
            • Idioms (form + example){'\n'}
            • Shows "Offline Data" badge when viewing cached data
          </ThemedText>
        </ThemedView>
      </Collapsible>

      <Collapsible title="💾 Offline Local Storage">
        <ThemedView style={styles.featureItem}>
          <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
            SQLite Database
          </ThemedText>
          <ThemedText style={styles.featureText}>
            • Stores all search results locally{'\n'}
            • Database fields:{'\n'}
            {'  '}- id (word ID){'\n'}
            {'  '}- lemma (for offline search){'\n'}
            {'  '}- raw_json (full JSON response){'\n'}
            {'  '}- updated_at (timestamp){'\n'}
            • Automatic caching of API responses{'\n'}
            • Fast local search capabilities
          </ThemedText>
        </ThemedView>
      </Collapsible>

      <Collapsible title="📡 Offline Mode">
        <ThemedView style={styles.featureItem}>
          <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
            Seamless Offline Experience
          </ThemedText>
          <ThemedText style={styles.featureText}>
            • Automatic network detection{'\n'}
            • Search uses local database when offline{'\n'}
            • Shows "No offline data found" if no match{'\n'}
            • Displays "Offline Mode" badge when using cached data{'\n'}
            • Graceful fallback to offline search on API errors
          </ThemedText>
        </ThemedView>
      </Collapsible>

      <Collapsible title="🔄 Retry Queue & Background Worker">
        <ThemedView style={styles.featureItem}>
          <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
            Smart Retry System
          </ThemedText>
          <ThemedText style={styles.featureText}>
            • Failed searches (network errors) are saved to queue{'\n'}
            • Background worker runs every 10 seconds:{'\n'}
            {'  '}- Checks if internet is available{'\n'}
            {'  '}- Retries queued searches{'\n'}
            {'  '}- On success: saves results and removes from queue{'\n'}
            {'  '}- On failure: increments retry count{'\n'}
            • Stops retrying after 3 failures{'\n'}
            • Queue persists across app restarts
          </ThemedText>
        </ThemedView>
      </Collapsible>

      <Collapsible title="🎨 Themed Components">
        <ThemedView style={styles.featureItem}>
          <ThemedText type="defaultSemiBold" style={styles.featureTitle}>
            Custom Themed UI
          </ThemedText>
          <ThemedText style={styles.featureText}>
            • ThemedText - Text with light/dark mode support{'\n'}
            • ThemedTextInput - Input field with theming{'\n'}
            • ThemedButton - Button with multiple variants{'\n'}
            • ThemedView - View with theme-aware background{'\n'}
            • Automatic light/dark mode adaptation
          </ThemedText>
        </ThemedView>
      </Collapsible>
    </ParallaxScrollView>
  );
}

const styles = StyleSheet.create({
  headerImage: {
    color: '#808080',
    bottom: -90,
    left: -35,
    position: 'absolute',
  },
  titleContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    padding: 2,
  },
  description: {
    marginBottom: 16,
    fontSize: 16,
    lineHeight: 24,
  },
  featureItem: {
    marginTop: 8,
  },
  featureTitle: {
    marginBottom: 8,
    fontSize: 16,
  },
  featureText: {
    fontSize: 14,
    lineHeight: 20,
  },
});

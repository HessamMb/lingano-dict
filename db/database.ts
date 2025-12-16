import * as SQLite from 'expo-sqlite';

export interface WordRecord {
  id: string | number;
  lemma: string;
  raw_json: string;
  updated_at: number;
}

export interface QueueRecord {
  id?: number;
  search_term: string;
  retry_count: number;
  created_at: number;
}

class DatabaseService {
  private db: SQLite.SQLiteDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  async ensureInitialized(): Promise<void> {
    if (this.db) {
      return; // Already initialized
    }

    if (this.initPromise) {
      return this.initPromise; // Initialization in progress, wait for it
    }

    // Start initialization
    this.initPromise = this.init();
    try {
      await this.initPromise;
    } catch (error) {
      this.initPromise = null; // Reset on error so we can retry
      throw error;
    }
  }

  async init(): Promise<void> {
    try {
      if (this.db) {
        return; // Already initialized
      }

      this.db = await SQLite.openDatabaseAsync('dictionary.db');
      
      if (!this.db) {
        throw new Error('Failed to open database - database instance is null');
      }
      
      // Drop existing table if it exists (to handle schema migration from INTEGER to TEXT id)
      // In production, you'd want a proper migration, but for development this is fine
      try {
        await this.db.execAsync(`DROP TABLE IF EXISTS words;`);
      } catch (e) {
        // Ignore errors if table doesn't exist
        console.log('Note: Could not drop words table (may not exist):', e);
      }
      
      // Create words table with TEXT id to support string IDs from API
      await this.db.execAsync(`
        CREATE TABLE IF NOT EXISTS words (
          id TEXT PRIMARY KEY,
          lemma TEXT NOT NULL,
          raw_json TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );
      `);

      // Create index for faster searches
      await this.db.execAsync(`
        CREATE INDEX IF NOT EXISTS idx_words_lemma ON words(lemma);
      `);

      // Create queue table
      await this.db.execAsync(`
        CREATE TABLE IF NOT EXISTS search_queue (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          search_term TEXT NOT NULL,
          retry_count INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL
        );
      `);

      console.log('Database initialized successfully');
    } catch (error) {
      console.error('Failed to initialize database:', error);
      this.db = null; // Reset on error
      throw error;
    }
  }

  async saveWord(word: WordRecord): Promise<void> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    await this.db.runAsync(
      `INSERT OR REPLACE INTO words (id, lemma, raw_json, updated_at) VALUES (?, ?, ?, ?)`,
      [word.id, word.lemma, word.raw_json, word.updated_at]
    );
  }

  async saveWords(words: WordRecord[]): Promise<void> {
    await this.ensureInitialized();
    
    for (const word of words) {
      await this.saveWord(word);
    }
  }

  async searchWords(searchTerm: string): Promise<WordRecord[]> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    const results = await this.db.getAllAsync<WordRecord>(
      `SELECT * FROM words WHERE lemma LIKE ? ORDER BY updated_at DESC LIMIT 20`,
      [`%${searchTerm}%`]
    );
    
    return results;
  }

  async getWordById(id: string | number): Promise<WordRecord | null> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    const result = await this.db.getFirstAsync<WordRecord>(
      `SELECT * FROM words WHERE id = ?`,
      [id.toString()]
    );
    
    return result || null;
  }

  async addToQueue(searchTerm: string): Promise<void> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    // Check if already in queue
    const existing = await this.db.getFirstAsync<QueueRecord>(
      `SELECT * FROM search_queue WHERE search_term = ?`,
      [searchTerm]
    );
    
    if (existing) {
      // Update retry count if it exists
      await this.db.runAsync(
        `UPDATE search_queue SET retry_count = retry_count + 1, created_at = ? WHERE search_term = ?`,
        [Date.now(), searchTerm]
      );
    } else {
      // Add new entry
      await this.db.runAsync(
        `INSERT INTO search_queue (search_term, retry_count, created_at) VALUES (?, ?, ?)`,
        [searchTerm, 0, Date.now()]
      );
    }
  }

  async getQueueItems(maxRetries: number = 3): Promise<QueueRecord[]> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    const results = await this.db.getAllAsync<QueueRecord>(
      `SELECT * FROM search_queue WHERE retry_count < ? ORDER BY created_at ASC`,
      [maxRetries]
    );
    
    return results;
  }

  async removeFromQueue(searchTerm: string): Promise<void> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    await this.db.runAsync(
      `DELETE FROM search_queue WHERE search_term = ?`,
      [searchTerm]
    );
  }

  async incrementQueueRetry(searchTerm: string): Promise<void> {
    await this.ensureInitialized();
    
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    
    await this.db.runAsync(
      `UPDATE search_queue SET retry_count = retry_count + 1 WHERE search_term = ?`,
      [searchTerm]
    );
  }
}

export const dbService = new DatabaseService();



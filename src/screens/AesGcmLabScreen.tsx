/**
 * AesGcmLab — Main Screen
 *
 * A visual mini-lab demonstrating:
 *  1. Key generation (random or passphrase-derived)
 *  2. AES-256-GCM Encryption
 *  3. AES-256-GCM Decryption + Auth Tag verification
 *
 * Layout:
 *   [Input]
 *   [Key Section]
 *   ──── ENCRYPT ────
 *   [Ciphertext | IV | Auth Tag]
 *   ──── DECRYPT ────
 *   [Decrypted plaintext + verification status]
 *   [Console Log Panel]
 */

import { useState, useRef, useCallback, FC } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  SafeAreaView,
  StatusBar,
} from 'react-native';

import {
  encryptAesGcm,
  decryptAesGcm,
  generateKey,
  deriveKeyFromPassphrase,
  truncateHex,
  AesGcmEncryptResult,
  AesGcmDecryptResult,
} from '../crypto/aesGcm';
import { CryptoCard } from '../components/CryptoCard';
import { StepDivider } from '../components/StepDivider';
import { Colors, Spacing, Radius, FontFamily } from '../theme';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LogEntry {
  id: string;
  ts: string;
  level: 'info' | 'success' | 'warn' | 'error';
  msg: string;
}

// ─── Component ───────────────────────────────────────────────────────────────

export const AesGcmScreen: FC = () => {
  // Input state
  const [plaintext, setPlaintext] = useState<string>(
    'Hello from AesGcmLab! 🔐',
  );
  const [passphrase, setPassphrase] = useState<string>('my-secret-pass');
  const [usePassphrase, setUsePassphrase] = useState<boolean>(false);

  // Crypto state
  const [currentKey, setCurrentKey] = useState<string>('');
  const [encryptResult, setEncryptResult] =
    useState<AesGcmEncryptResult | null>(null);
  const [decryptResult, setDecryptResult] =
    useState<AesGcmDecryptResult | null>(null);

  // UI state
  const [isEncrypting, setIsEncrypting] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);

  // Console logs
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logIdRef = useRef(0);

  // ─── Logging ──────────────────────────────────────────────────────────────

  const addLog = useCallback((level: LogEntry['level'], msg: string) => {
    const id = String(logIdRef.current++);
    const ts = new Date().toISOString().slice(11, 23); // HH:mm:ss.ms
    setLogs(prev => [{ id, ts, level, msg }, ...prev].slice(0, 50));
    // Also log to Metro console
    const tag =
      level === 'error'
        ? '🔴'
        : level === 'warn'
        ? '🟡'
        : level === 'success'
        ? '🟢'
        : '🔵';
    console.log(`[AesGcmLab ${ts}] ${tag} ${msg}`);
  }, []);

  // ─── Handlers ─────────────────────────────────────────────────────────────

  const handleEncrypt = useCallback(async () => {
    if (!plaintext.trim()) {
      addLog('warn', 'Plaintext is empty — enter a message first');
      return;
    }

    setIsEncrypting(true);
    setEncryptResult(null);
    setDecryptResult(null);

    try {
      addLog(
        'info',
        `Starting encryption — engine: ${
          usePassphrase ? 'passphrase-derived key' : 'random key'
        }`,
      );

      let keyHex: string;

      if (usePassphrase) {
        addLog(
          'info',
          `Deriving AES-256 key via PBKDF2-SHA256 (100,000 iter)…`,
        );
        const derived = deriveKeyFromPassphrase(passphrase);
        keyHex = derived.keyHex;
        addLog('info', `Key derived. Salt: ${truncateHex(derived.saltHex, 8)}`);
      } else {
        keyHex = generateKey();
        addLog('info', `Generated random key: ${truncateHex(keyHex, 8)}…`);
      }

      setCurrentKey(keyHex);

      // Small delay to let UI update before CPU-bound crypto
      await new Promise<void>(r => setTimeout(() => r(), 50));

      const result = encryptAesGcm(plaintext, keyHex);
      setEncryptResult(result);
      console.log({ result });

      addLog(
        'success',
        `Encrypted ${result.plaintextLength} chars → ${
          result.ciphertext.length / 2
        } bytes`,
      );
      addLog(
        'info',
        `Engine: ${result.engine} | IV: ${truncateHex(
          result.iv,
          6,
        )} | Tag: ${truncateHex(result.authTag, 6)}`,
      );
      addLog(
        'info',
        `Ciphertext (hex): ${truncateHex(result.ciphertext, 10)}…`,
      );
    } catch (e: any) {
      addLog('error', `Encryption failed: ${e?.message ?? String(e)}`);
    } finally {
      setIsEncrypting(false);
    }
  }, [plaintext, passphrase, usePassphrase, addLog]);

  const handleDecrypt = useCallback(async () => {
    if (!encryptResult) {
      addLog('warn', 'No encrypted data — run Encrypt first');
      return;
    }

    setIsDecrypting(true);
    setDecryptResult(null);

    try {
      addLog(
        'info',
        `Starting decryption with engine: ${encryptResult.engine}…`,
      );

      await new Promise<void>(r => setTimeout(() => r(), 50));

      const result = decryptAesGcm(encryptResult);
      setDecryptResult(result);
      console.log({ decrypted: result });
      if (result.verified) {
        addLog('success', `✓ Auth tag verified — data integrity confirmed`);
        addLog('success', `Decrypted: "${result.plaintext}"`);
      } else {
        addLog('error', `✗ Auth tag mismatch — data may have been tampered!`);
      }
    } catch (e: any) {
      addLog('error', `Decryption failed: ${e?.message ?? String(e)}`);
    } finally {
      setIsDecrypting(false);
    }
  }, [encryptResult, addLog]);

  const handleTamperTest = useCallback(async () => {
    if (!encryptResult) {
      addLog('warn', 'Encrypt a message first before running the tamper test');
      return;
    }

    addLog(
      'warn',
      '⚠ Tamper test: corrupting ciphertext by flipping first byte…',
    );

    // Flip the first hex byte of ciphertext
    const firstByte = parseInt(encryptResult.ciphertext.slice(0, 2), 16);
    const flipped = (firstByte ^ 0xff).toString(16).padStart(2, '0');
    const tamperedCiphertext = flipped + encryptResult.ciphertext.slice(2);

    const tamperedResult: AesGcmEncryptResult = {
      ...encryptResult,
      ciphertext: tamperedCiphertext,
    };

    setIsDecrypting(true);
    setDecryptResult(null);

    await new Promise<void>(r => setTimeout(() => r(), 50));

    const result = decryptAesGcm(tamperedResult);
    setDecryptResult(result);
    console.log({ tamperTest: result });
    if (!result.verified) {
      addLog(
        'success',
        `✓ Tamper detected! Auth tag mismatch — GCM integrity works`,
      );
    } else {
      addLog('warn', `Tamper was not detected (fallback engine limitation)`);
    }
    setIsDecrypting(false);
  }, [encryptResult, addLog]);

  const handleClearAll = useCallback(() => {
    setCurrentKey('');
    setEncryptResult(null);
    setDecryptResult(null);
    setLogs([]);
    addLog('info', 'Lab cleared — ready for new test');
  }, [addLog]);

  // ─── Render ───────────────────────────────────────────────────────────────

  const logColors: Record<LogEntry['level'], string> = {
    info: Colors.textSecondary,
    success: Colors.success,
    warn: Colors.warning,
    error: Colors.danger,
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.bg} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>AES-GCM Lab</Text>
          <Text style={styles.headerSub}>
            react-native-quick-crypto + crypto-js
          </Text>
        </View>

        {/* ── INPUT SECTION ──────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>01 — MESSAGE</Text>

          <View style={styles.inputWrapper}>
            <TextInput
              style={styles.input}
              value={plaintext}
              onChangeText={setPlaintext}
              placeholder="Enter plaintext to encrypt…"
              placeholderTextColor={Colors.textMuted}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* ── KEY SECTION ────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>02 — KEY</Text>

          <View style={styles.toggleRow}>
            <Text style={styles.toggleLabel}>Use passphrase (PBKDF2)</Text>
            <Switch
              value={usePassphrase}
              onValueChange={setUsePassphrase}
              trackColor={{
                false: Colors.bgHighlight,
                true: Colors.secondary + '88',
              }}
              thumbColor={
                usePassphrase ? Colors.secondary : Colors.textSecondary
              }
            />
          </View>

          {usePassphrase && (
            <View style={styles.inputWrapper}>
              <TextInput
                style={styles.inputMono}
                value={passphrase}
                onChangeText={setPassphrase}
                placeholder="Enter passphrase…"
                placeholderTextColor={Colors.textMuted}
                secureTextEntry
              />
            </View>
          )}

          {currentKey !== '' && (
            <CryptoCard
              label="AES-256 Key (256-bit / 32 bytes)"
              value={currentKey}
              accentColor={Colors.stepKey}
              badge="256-bit"
              isHex
              copyable
            />
          )}
        </View>

        {/* ── ENCRYPT BUTTON ─────────────────────────────────────────────── */}
        <TouchableOpacity
          style={[styles.btn, styles.btnEncrypt]}
          onPress={handleEncrypt}
          activeOpacity={0.8}
          disabled={isEncrypting}
        >
          {isEncrypting ? (
            <ActivityIndicator color={Colors.bg} size="small" />
          ) : (
            <Text style={styles.btnText}>🔒 Encrypt</Text>
          )}
        </TouchableOpacity>

        {/* ── ENCRYPT RESULTS ────────────────────────────────────────────── */}
        {encryptResult && (
          <>
            <StepDivider
              label="AES-256-GCM Encrypted"
              color={Colors.stepEncrypt}
            />

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>03 — CIPHERTEXT</Text>

              <CryptoCard
                label="Original Plaintext"
                value={plaintext}
                accentColor={Colors.primary}
                badge="UTF-8"
              />

              <CryptoCard
                label="Ciphertext (encrypted bytes)"
                value={encryptResult.ciphertext}
                accentColor={Colors.stepEncrypt}
                badge={encryptResult.engine}
                isHex
                copyable
              />

              <View style={styles.row}>
                <CryptoCard
                  label="IV / Nonce (12 bytes)"
                  value={encryptResult.iv}
                  accentColor={Colors.primary}
                  badge="96-bit"
                  isHex
                  copyable
                  style={styles.halfCard}
                />
                <CryptoCard
                  label="Auth Tag (16 bytes)"
                  value={encryptResult.authTag}
                  accentColor={Colors.secondary}
                  badge="128-bit"
                  isHex
                  copyable
                  style={styles.halfCard}
                />
              </View>

              <CryptoCard
                label="Encryption metadata"
                value={
                  `Algorithm: ${encryptResult.algorithm}\n` +
                  `Engine: ${encryptResult.engine}\n` +
                  `Plaintext length: ${encryptResult.plaintextLength} chars\n` +
                  `Encrypted at: ${encryptResult.encryptedAt}`
                }
                accentColor={Colors.textMuted}
              />
            </View>
          </>
        )}

        {/* ── DECRYPT BUTTONS ────────────────────────────────────────────── */}
        {encryptResult && (
          <View style={styles.row}>
            <TouchableOpacity
              style={[styles.btn, styles.btnDecrypt, styles.flex1]}
              onPress={handleDecrypt}
              activeOpacity={0.8}
              disabled={isDecrypting}
            >
              {isDecrypting ? (
                <ActivityIndicator color={Colors.bg} size="small" />
              ) : (
                <Text style={styles.btnText}>🔓 Decrypt</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.btn, styles.btnTamper, styles.flex1]}
              onPress={handleTamperTest}
              activeOpacity={0.8}
              disabled={isDecrypting}
            >
              <Text style={[styles.btnText, { color: Colors.warning }]}>
                ⚠ Tamper Test
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── DECRYPT RESULTS ────────────────────────────────────────────── */}
        {decryptResult && (
          <>
            <StepDivider
              label="Decryption + Verification"
              color={Colors.stepDecrypt}
            />

            <View style={styles.section}>
              <Text style={styles.sectionLabel}>04 — DECRYPTED</Text>

              <CryptoCard
                label="Decrypted Plaintext"
                value={decryptResult.plaintext || '(empty — auth tag mismatch)'}
                accentColor={
                  decryptResult.verified ? Colors.success : Colors.danger
                }
                badge={decryptResult.verified ? 'VERIFIED ✓' : 'TAMPERED ✗'}
                status={decryptResult.verified ? 'ok' : 'error'}
              />

              <CryptoCard
                label="Decryption metadata"
                value={
                  `Auth tag verified: ${
                    decryptResult.verified ? 'YES ✓' : 'NO ✗'
                  }\n` +
                  `Engine: ${decryptResult.engine}\n` +
                  `Decrypted at: ${decryptResult.decryptedAt}`
                }
                accentColor={
                  decryptResult.verified ? Colors.success : Colors.danger
                }
              />
            </View>
          </>
        )}

        {/* ── CONSOLE LOG ────────────────────────────────────────────────── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionLabel}>CONSOLE LOG</Text>
            <TouchableOpacity onPress={handleClearAll} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>Clear All</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.console}>
            {logs.length === 0 ? (
              <Text style={styles.consolePlaceholder}>
                {'> '}Waiting for crypto operations…
              </Text>
            ) : (
              logs.map(log => (
                <View key={log.id} style={styles.logRow}>
                  <Text style={styles.logTs}>{log.ts}</Text>
                  <Text
                    style={[styles.logMsg, { color: logColors[log.level] }]}
                  >
                    {log.msg}
                  </Text>
                </View>
              ))
            )}
          </View>
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
};

// ─── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.bg,
  },
  scroll: {
    flex: 1,
  },
  container: {
    padding: Spacing.lg,
  },

  // Header
  header: {
    marginBottom: Spacing.xl,
    paddingTop: Spacing.sm,
  },
  headerTitle: {
    color: Colors.primary,
    fontSize: 28,
    fontWeight: '800',
    fontFamily: FontFamily.mono,
    letterSpacing: -0.5,
  },
  headerSub: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 4,
    fontFamily: FontFamily.mono,
  },

  // Section
  section: {
    marginBottom: Spacing.lg,
  },
  sectionLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
    fontFamily: FontFamily.mono,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },

  // Inputs
  inputWrapper: {
    backgroundColor: Colors.bgInput,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  input: {
    color: Colors.textPrimary,
    fontSize: 14,
    padding: Spacing.md,
    minHeight: 72,
    lineHeight: 20,
  },
  inputMono: {
    color: Colors.textCode,
    fontSize: 13,
    padding: Spacing.md,
    fontFamily: FontFamily.mono,
  },

  // Toggle
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.bgCard,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  toggleLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
  },

  // Buttons
  btn: {
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  btnEncrypt: {
    backgroundColor: Colors.primary,
  },
  btnDecrypt: {
    backgroundColor: Colors.success,
    marginRight: Spacing.xs,
  },
  btnTamper: {
    backgroundColor: Colors.bgHighlight,
    borderWidth: 1,
    borderColor: Colors.warning + '55',
    marginLeft: Spacing.xs,
  },
  btnText: {
    color: Colors.bg,
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 0.3,
  },
  flex1: {
    flex: 1,
  },

  // Layout helpers
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  halfCard: {
    flex: 1,
  },

  // Console
  console: {
    backgroundColor: '#060b14',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    minHeight: 120,
    maxHeight: 300,
  },
  consolePlaceholder: {
    color: Colors.textMuted,
    fontFamily: FontFamily.mono,
    fontSize: 12,
  },
  logRow: {
    flexDirection: 'row',
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  logTs: {
    color: Colors.textMuted,
    fontFamily: FontFamily.mono,
    fontSize: 10,
    marginRight: Spacing.sm,
    paddingTop: 1,
  },
  logMsg: {
    fontFamily: FontFamily.mono,
    fontSize: 11,
    flex: 1,
    lineHeight: 16,
  },

  // Clear button
  clearBtn: {
    backgroundColor: Colors.bgHighlight,
    borderRadius: Radius.sm,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 3,
  },
  clearBtnText: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '600',
  },

  bottomPad: {
    height: Spacing.xxl,
  },
});

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import LOGO from '../assets/dossie.png';
import APPLE_LOGO from '../assets/apple-logo.png';
import GOOGLE_LOGO from '../assets/google-g.png';

type Props = NativeStackScreenProps<RootStackParamList, 'SignIn'>;

const { width: W, height: H } = Dimensions.get('window');

GoogleSignin.configure({
  iosClientId:
    '222174244062-i2hoekn475nhqqt6ghfkues7phva51qc.apps.googleusercontent.com',
  scopes: ['https://www.googleapis.com/auth/drive'],
});

// ── Constants ────────────────────────────────────────────────────────────────
const SHAPE_W = W * 0.43;
const SHAPE_H = W * 0.54;
const DECO_H = H * 0.44;
const LOGO_CENTER_Y = DECO_H / 2 + 10;

export default function SignInScreen({ navigation }: Props) {
  const [checking, setChecking] = useState(true);
  const [signingIn, setSigningIn] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (GoogleSignin.hasPreviousSignIn()) {
      GoogleSignin.signInSilently()
        .then(() => navigation.replace('FileList'))
        .catch(() => setChecking(false));
    } else {
      setChecking(false);
    }
  }, [navigation]);

  const handleGoogleSignIn = async () => {
    setSigningIn('google');
    setError(null);
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      await GoogleSignin.signIn();
      navigation.replace('FileList');
    } catch (err: any) {
      setError(err.message ?? 'Sign in failed');
    } finally {
      setSigningIn(null);
    }
  };

  if (checking) {
    return (
      <View style={styles.loading}>
        <StatusBar barStyle="dark-content" backgroundColor="#FAF6F6" />
        <ActivityIndicator size="large" color="#D4553A" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF6F6" />

      {/* ── Decorative document shapes — centered on logo ── */}
      <View pointerEvents="none" style={styles.decoContainer}>
        <View style={styles.shapeBack} />
        <View style={styles.shapeFront} />
      </View>

      {/* ── Main content column ── */}
      <View style={styles.screen}>

        {/* Hero: logo floating over the shapes */}
        <View style={styles.hero}>
          <View style={styles.logoCard}>
            <Image source={LOGO} style={styles.logo} resizeMode="contain" />
          </View>
        </View>

        {/* Copy */}
        <Text style={styles.title}>Welcome to Dossie</Text>
        <Text style={styles.subtitle}>
          Sign in to start managing your documents.
        </Text>

        {error != null && <Text style={styles.error}>{error}</Text>}

        {/* Provider divider */}
        <View style={styles.providerRow}>
          <View style={styles.line} />
          <Text style={styles.providerLabel}>CHOOSE YOUR PROVIDER</Text>
          <View style={styles.line} />
        </View>

        {/* ── Sign in with Apple ──
            Button design follows Apple's Sign in with Apple HIG:
            black button, Apple logo left, "Sign in with Apple" centred. */}
        <TouchableOpacity
          style={styles.appleBtn}
          onPress={() => {}}
          disabled={signingIn !== null}
          activeOpacity={0.82}>
          {signingIn === 'apple' ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Image source={APPLE_LOGO} style={styles.appleIcon} resizeMode="contain" />
              <Text style={styles.appleLabel}>Sign in with Apple</Text>
            </>
          )}
        </TouchableOpacity>

        {/* ── Sign in with Google ──
            Button design follows Google's Sign in with Google branding guidelines:
            white button, Google G logo left, "Sign in with Google" centred. */}
        <TouchableOpacity
          style={styles.googleBtn}
          onPress={handleGoogleSignIn}
          disabled={signingIn !== null}
          activeOpacity={0.82}>
          {signingIn === 'google' ? (
            <ActivityIndicator color="#4285F4" />
          ) : (
            <>
              <Image source={GOOGLE_LOGO} style={styles.googleIcon} resizeMode="contain" />
              <Text style={styles.googleLabel}>Sign in with Google</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            {'By signing up, you agree to our '}
            <Text style={styles.footerLink}>Terms</Text>
            {' and\n'}
            <Text style={styles.footerLink}>Privacy Policy</Text>
            {'.'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

// ── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAF6F6',
  },
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF6F6',
  },

  // Decorative shapes ─────────────────────────────────────────────────────────
  decoContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: DECO_H,
    overflow: 'hidden',
  },
  shapeBack: {
    position: 'absolute',
    width: SHAPE_W,
    height: SHAPE_H,
    backgroundColor: '#F0E3DF',
    borderRadius: 18,
    // vertically centred on the logo
    top: LOGO_CENTER_Y - SHAPE_H / 2 - 8,
    left: W * 0.47,
    transform: [{ rotate: '-7deg' }],
  },
  shapeFront: {
    position: 'absolute',
    width: SHAPE_W * 0.9,
    height: SHAPE_H * 0.88,
    backgroundColor: '#E8D4CF',
    borderRadius: 18,
    // vertically centred on the logo with slight downward offset
    top: LOGO_CENTER_Y - (SHAPE_H * 0.88) / 2 + 6,
    left: W * 0.17,
    transform: [{ rotate: '5deg' }],
  },

  // Layout ────────────────────────────────────────────────────────────────────
  screen: {
    flex: 1,
    paddingHorizontal: 24,
  },
  hero: {
    height: DECO_H,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Logo card ─────────────────────────────────────────────────────────────────
  logoCard: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1E2235',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 6,
  },
  logo: {
    width: 64,
    height: 64,
  },

  // Typography ────────────────────────────────────────────────────────────────
  title: {
    fontFamily: 'Ubuntu-Bold',
    fontSize: 29,
    color: '#1E2235',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: 'Ubuntu-Regular',
    fontSize: 14,
    color: '#7A7A8A',
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 28,
  },
  error: {
    fontFamily: 'Ubuntu-Regular',
    fontSize: 13,
    color: '#D44242',
    textAlign: 'center',
    marginBottom: 14,
  },

  // Provider divider ──────────────────────────────────────────────────────────
  providerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
    gap: 10,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#D6D0D0',
  },
  providerLabel: {
    fontFamily: 'Ubuntu-Regular',
    fontSize: 10,
    fontWeight: 700,
    color: '#4d4854',
    letterSpacing: 1.3,
  },

  // Apple button (black, per Apple HIG) ──────────────────────────────────────
  appleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#030305',
    borderRadius: 14,
    height: 56,
    marginBottom: 12,
    gap: 12,
    shadowColor: '#1E2235',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 5,
  },
  appleIcon: {
    width: 18,
    height: 22,
  },
  appleLabel: {
    fontFamily: 'Ubuntu-Medium',
    fontSize: 16,
    color: '#FFF',
  },

  // Google button (white, per Google branding guidelines) ─────────────────────
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFF',
    borderRadius: 14,
    height: 56,
    borderWidth: 1.5,
    borderColor: '#E2DDDD',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 1,
  },
  googleIcon: {
    width: 22,
    height: 22,
  },
  googleLabel: {
    fontFamily: 'Ubuntu-Medium',
    fontSize: 16,
    color: '#1E2235',
  },

  // Footer ────────────────────────────────────────────────────────────────────
  footer: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 16,
    paddingTop: 20,
  },
  footerText: {
    fontFamily: 'Ubuntu-Regular',
    fontSize: 12,
    color: '#8A8A9A',
    textAlign: 'center',
    lineHeight: 20,
  },
  footerLink: {
    fontFamily: 'Ubuntu-Bold',
    color: '#1E2235',
  },
});

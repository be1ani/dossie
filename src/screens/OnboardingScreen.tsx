import React, { useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';

import AI_IMG from '../assets/dossie-AI.png';
import CLOUD_IMG from '../assets/dossie-cloud.png';
import SECURE_IMG from '../assets/dossie-secure.png';

type Props = NativeStackScreenProps<RootStackParamList, 'Onboarding'>;

const { width: W, height: H } = Dimensions.get('window');
const IMG_H = H * 0.44;

const SLIDES = [
  {
    image: AI_IMG,
    title: 'Work Smarter',
    subtitle:
      'Your documents, supercharged by AI. Instantly find, summarise, and act on any file.',
    accent: '#D4553A',
  },
  {
    image: CLOUD_IMG,
    title: 'Everything in Sync',
    subtitle:
      'Seamlessly connected to Google Drive and iCloud. Your files, always up to date.',
    accent: '#3A7BD4',
  },
  {
    image: SECURE_IMG,
    title: 'Secure & Private',
    subtitle:
      'End-to-end encryption. No data leaves your device without your explicit consent.',
    accent: '#2EAA6D',
  },
] as const;

export default function OnboardingScreen({ navigation }: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(1)).current;
  const dotWidths = useRef(
    SLIDES.map((_, i) => new Animated.Value(i === 0 ? 24 : 8)),
  ).current;

  const goTo = (index: number) => {
    if (index === currentIndex) return;

    Animated.spring(slideAnim, {
      toValue: -index * W,
      useNativeDriver: true,
      damping: 18,
      stiffness: 110,
    }).start();

    dotWidths.forEach((anim, i) => {
      Animated.spring(anim, {
        toValue: i === index ? 24 : 8,
        useNativeDriver: false,
        damping: 15,
        stiffness: 120,
      }).start();
    });

    Animated.timing(textOpacity, {
      toValue: 0,
      duration: 100,
      useNativeDriver: true,
    }).start(() => {
      setCurrentIndex(index);
      Animated.timing(textOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }).start();
    });
  };

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      goTo(currentIndex + 1);
    } else {
      navigation.replace('SignIn');
    }
  };

  const slide = SLIDES[currentIndex];
  const isLast = currentIndex === SLIDES.length - 1;

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#FAF6F6" />

      <View style={styles.topBar}>
        {!isLast && (
          <TouchableOpacity
            onPress={() => navigation.replace('SignIn')}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[styles.skipText, { color: slide.accent }]}>Skip</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Horizontal illustration strip */}
      <View style={styles.viewport}>
        <Animated.View
          style={[styles.track, { transform: [{ translateX: slideAnim }] }]}>
          {SLIDES.map((s, i) => (
            <View key={i} style={styles.slide}>
              <Image
                source={s.image}
                style={styles.illustration}
                resizeMode="contain"
              />
            </View>
          ))}
        </Animated.View>
      </View>

      {/* Text fades in/out between slides */}
      <Animated.View style={[styles.textArea, { opacity: textOpacity }]}>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.subtitle}>{slide.subtitle}</Text>
      </Animated.View>

      {/* Dot indicators with animated pill width */}
      <View style={styles.dotsRow}>
        {SLIDES.map((_, i) => (
          <TouchableOpacity
            key={i}
            onPress={() => goTo(i)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Animated.View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    i === currentIndex ? slide.accent : '#D6D0D0',
                  width: dotWidths[i],
                },
              ]}
            />
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.btnWrap}>
        <TouchableOpacity
          style={[styles.nextBtn, { backgroundColor: slide.accent }]}
          onPress={handleNext}
          activeOpacity={0.85}>
          <Text style={styles.nextLabel}>
            {isLast ? 'Get Started' : 'Next'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FAF6F6',
  },
  topBar: {
    height: 48,
    paddingHorizontal: 24,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  skipText: {
    fontFamily: 'Ubuntu-Medium',
    fontSize: 14,
  },
  viewport: {
    width: W,
    height: IMG_H,
    overflow: 'hidden',
  },
  track: {
    flexDirection: 'row',
    width: W * 3,
    height: IMG_H,
  },
  slide: {
    width: W,
    height: IMG_H,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  illustration: {
    width: W - 48,
    height: IMG_H - 24,
  },
  textArea: {
    paddingHorizontal: 28,
    paddingTop: 12,
    paddingBottom: 4,
    minHeight: 110,
  },
  title: {
    fontFamily: 'Ubuntu-Bold',
    fontSize: 26,
    color: '#1E2235',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontFamily: 'Ubuntu-Regular',
    fontSize: 14,
    color: '#7A7A8A',
    textAlign: 'center',
    lineHeight: 22,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 20,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  btnWrap: {
    paddingHorizontal: 24,
    paddingBottom: 12,
  },
  nextBtn: {
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 5,
  },
  nextLabel: {
    fontFamily: 'Ubuntu-Bold',
    fontSize: 16,
    color: '#FFF',
    letterSpacing: 0.3,
  },
});

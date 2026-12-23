import React, { createContext, useContext, useState } from 'react';

const TRANSLATIONS = {
  en: {
    label: 'English',
    heroTitleTop: 'Intelligent Healthcare.',
    heroTitleBottom: 'Faster Emergency Response.',
    heroSubtitle:
      'AI-powered patient triage and real-time emergency alerting for smarter healthcare coordination.',
    ctaStart: 'Start Symptom Assessment',
    ctaDashboard: 'Open Doctor Dashboard',
    safetyNotice:
      'CareConnect AI provides preliminary urgency suggestions and is not a substitute for professional medical assessment.',
    chatGreeting: 'Hello! I am CareConnect Assistant. Please describe your symptoms.',
    chatPlaceholder: 'Describe your symptoms...',
    fallbackNotice: '',
  },
  te: {
    label: 'తెలుగు (Telugu)',
    heroTitleTop: 'తెలివైన ఆరోగ్య సంరక్షణ.',
    heroTitleBottom: 'వేగవంతమైన అత్యవసర స్పందన.',
    heroSubtitle:
      'మెరుగైన వైద్య సమన్వయం కోసం AI ఆధారిత రోగుల ట్రయాజ్ మరియు రియల్-టైమ్ అత్యవసర హెచ్చరికలు.',
    ctaStart: 'లక్షణాల అంచనా ప్రారంభించండి',
    ctaDashboard: 'డాక్టర్ డ్యాష్‌బోర్డ్ తెరవండి',
    safetyNotice:
      'CareConnect AI ప్రాథమిక అత్యవసరత సూచనలను మాత్రమే అందిస్తుంది; ఇది వృత్తిపరమైన వైద్య పరీక్షకు ప్రత్యామ్నాయం కాదు.',
    chatGreeting: 'నమస్కారం! నేను CareConnect Assistant. దయచేసి మీ లక్షణాలను వివరించండి.',
    chatPlaceholder: 'మీ లక్షణాలను వివరించండి...',
    fallbackNotice: 'Built-in Telugu localization active (external translation service unavailable).',
  },
  hi: {
    label: 'हिन्दी (Hindi)',
    heroTitleTop: 'स्मार्ट स्वास्थ्य सेवा।',
    heroTitleBottom: 'तेज़ आपातकालीन प्रतिक्रिया।',
    heroSubtitle:
      'बेहतर स्वास्थ्य समन्वय के लिए AI-संचालित रोगी ट्रायज और रियल-टाइम आपातकालीन अलर्ट।',
    ctaStart: 'लक्षण मूल्यांकन शुरू करें',
    ctaDashboard: 'डॉक्टर डैशबोर्ड खोलें',
    safetyNotice:
      'CareConnect AI प्रारंभिक तात्कालिकता सुझाव प्रदान करता है और यह पेशेवर चिकित्सकीय मूल्यांकन का विकल्प नहीं है।',
    chatGreeting: 'नमस्ते! मैं CareConnect Assistant हूँ। कृपया अपने लक्षण बताएं।',
    chatPlaceholder: 'अपने लक्षण बताएं...',
    fallbackNotice: 'Built-in Hindi localization active (external translation service unavailable).',
  },
};

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    return localStorage.getItem('careconnect-lang') || 'en';
  });

  const changeLanguage = (lang) => {
    const safe = TRANSLATIONS[lang] ? lang : 'en';
    setLanguage(safe);
    localStorage.setItem('careconnect-lang', safe);
  };

  return (
    <LanguageContext.Provider
      value={{ language, changeLanguage, t: TRANSLATIONS[language], languages: TRANSLATIONS }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

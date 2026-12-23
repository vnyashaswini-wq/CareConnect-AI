import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import PriorityBadge from '../components/PriorityBadge';
import ExplainablePanel from '../components/ExplainablePanel';

describe('CareConnect AI UI Components', () => {
  it('renders RED – CRITICAL priority badge', () => {
    render(<PriorityBadge priority="RED" />);
    expect(screen.getByText(/RED – CRITICAL/i)).toBeInTheDocument();
  });

  it('renders GREY – NEEDS REVIEW priority badge by default', () => {
    render(<PriorityBadge />);
    expect(screen.getByText(/GREY – NEEDS REVIEW/i)).toBeInTheDocument();
  });

  it('renders explainable rationale without fabricated confidence scores', () => {
    render(
      <ExplainablePanel
        assessment={{
          priority: 'RED',
          classification_reason: 'Potential emergency warning sign(s) detected: Chest pain / pressure.',
          recommended_escalation: 'Contact emergency services immediately.',
          detected_symptoms: ['Chest pain / pressure'],
          negated_symptoms: ['Mild fever'],
          warning_signs: ['Chest pain / pressure'],
          matched_rules: [
            { rule_id: 'chest_pain', label: 'Chest pain / pressure', matched_phrase: 'chest pain' },
          ],
          duration_extracted: '20 minutes',
          severity_extracted: 'severe',
          ai_mode: 'Local NLP Demo Mode',
        }}
      />
    );
    expect(screen.getByText(/Explainable Triage Rationale/i)).toBeInTheDocument();
    expect(screen.getByText(/Triggered Emergency Warning Signs/i)).toBeInTheDocument();
    expect(screen.getByText(/20 minutes/i)).toBeInTheDocument();
    expect(screen.getByText(/No fabricated confidence percentages/i)).toBeInTheDocument();
  });
});

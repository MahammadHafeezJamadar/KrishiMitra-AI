'use client';
import { useState } from 'react';
import {
  FileText,
  Printer,
  Share2,
  Copy,
  Check,
  BookmarkPlus,
  HeartPulse,
} from 'lucide-react';
import { useApp } from '../Provider';
import { db, getDiseaseText } from '../../lib/i18n';
import { isScanDiagnosisBlocked } from '../../lib/tools';
import { saveRecoveryCase } from '../../lib/recoveryDb';
import { VoiceControls } from './VoiceControls';
import { Tag } from './NeoUI';
import { BrandLogo } from './BrandLogo';

export function CropHealthReport({ scan, onSavedHistory, onCreatedRecovery }) {
  const { t, lang, profile, record, refreshRecoveryCases } = useApp();
  const [copied, setCopied] = useState(false);
  const [savedCase, setSavedCase] = useState(false);
  const [savedHist, setSavedHist] = useState(false);

  if (!scan) return null;

  const isReferenceMode = Boolean(scan.isReferenceMode);
  const isKnownDb = !isReferenceMode && db.includes(scan.diseaseKey);
  const blocked = !isReferenceMode && isScanDiagnosisBlocked(scan);
  const diseaseTitle = isReferenceMode
    ? scan.diseaseName || scan.rawLabel
    : isKnownDb
    ? getDiseaseText(lang, scan.diseaseKey, 'name')
    : scan.rawLabel || scan.diseaseKey;
  const preventionText = isReferenceMode
    ? (scan.recommendations || []).join(' ')
    : isKnownDb && !blocked
    ? getDiseaseText(lang, scan.diseaseKey, 'prevention')
    : t('precautionsBody');
  const advisoryText = isReferenceMode
    ? (scan.symptoms || []).join(' ')
    : blocked
    ? t('treatmentLockedNotice')
    : isKnownDb
    ? getDiseaseText(lang, scan.diseaseKey, 'treatment')
    : t('aiPlanDisclaimer');
  const statusLabel = isReferenceMode
    ? scan.healthStatusLabel || 'Reference Mode'
    : blocked
    ? t('diagnosisWithheldBadge')
    : scan.healthy
    ? t('statusHealthy')
    : t('statusInfected');

  const reportPlainText = isReferenceMode
    ? [
        `KRISHIMITRA AI — ${t('digitalReport')} (REFERENCE MODE)`,
        `${t('teamName')} · ${t('teamTagline')}`,
        '============================================================',
        'Mode: Reference Mode (Visual Exhibition Reference — Not AI Model Inference)',
        profile.name ? `${t('farmerName')}: ${profile.name}` : '',
        `${t('taskDate')}: ${new Date(scan.timestamp).toLocaleString()}`,
        `Crop: ${scan.cropName}`,
        scan.scientificName ? `Scientific Name: ${scan.scientificName}` : '',
        `${scan.findingLabel || 'Reference Finding'}: ${diseaseTitle}`,
        `Health Status: ${statusLabel}`,
        scan.estimatedVisibleDamage ? `Estimated Visible Damage: ${scan.estimatedVisibleDamage}` : '',
        scan.symptoms?.length ? `Symptoms:\n- ${scan.symptoms.join('\n- ')}` : '',
        scan.possibleCauses?.length ? `Possible Causes:\n- ${scan.possibleCauses.join('\n- ')}` : '',
        scan.recommendations?.length ? `Recommendations:\n- ${scan.recommendations.join('\n- ')}` : '',
        `Note: ${scan.modelLimitations || 'Reference observation only. Consult an agricultural expert before treatment.'}`,
        '============================================================',
      ]
        .filter(Boolean)
        .join('\n')
    : [
        `KRISHIMITRA AI — ${t('digitalReport')}`,
        `${t('teamName')} · ${t('teamTagline')}`,
        '============================================================',
        profile.name ? `${t('farmerName')}: ${profile.name}` : '',
        `${t('taskDate')}: ${new Date(scan.timestamp).toLocaleString()}`,
        `${t('cropName')}: ${scan.cropName}`,
        `${t('predictedDisease')}: ${diseaseTitle}`,
        `${t('healthStatus')}: ${statusLabel}`,
        `${t('confidenceScore')}: ${scan.confidence !== null ? `${scan.confidence}%` : 'N/A'}`,
        scan.top3?.length
          ? `${t('top3Predictions')}: ${scan.top3
              .map((x, i) => `${i + 1}. ${x.label} (${x.confidence}%)`)
              .join(' | ')}`
          : '',
        `${t('preventionMeasures')}: ${preventionText}`,
        `${t('sprayAdvisory')}: ${advisoryText}`,
        `Limitations: ${scan.modelLimitations || t('gradcamNote')}`,
        '============================================================',
        t('disclaimer'),
      ]
        .filter(Boolean)
        .join('\n');

  function handlePrintOrPdf() {
    const win = window.open('', '_blank', 'width=820,height=900');
    if (!win) {
      window.print();
      return;
    }
    const imgHtml = scan.imageDataUrl
      ? `<img src="${scan.imageDataUrl}" alt="Leaf" style="max-width:260px;border:2px solid #14532D;border-radius:10px;" />`
      : '';
    const gradHtml =
      !isReferenceMode && scan.gradcamAvailable && scan.gradcamBase64
        ? `<img src="${scan.gradcamBase64}" alt="Grad-CAM" style="max-width:260px;border:2px solid #14532D;border-radius:10px;" />`
        : '';
    const logoUrl = `${window.location.origin}/branding/logo-transparent.png`;
    win.document.write(`<!doctype html>
<html><head><title>KrishiMitra AI — ${isReferenceMode ? 'Reference Mode — ' : ''}${diseaseTitle}</title>
<style>
  body { font-family: Arial, sans-serif; padding: 28px; color: #17251B; background: #fff; }
  .box { border: 2px solid #14532D; border-radius: 10px; padding: 18px; margin-bottom: 16px; }
  .head { background: #F8F7F0; padding: 16px; border: 2px solid #14532D; border-radius: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .row { display: flex; gap: 16px; flex-wrap: wrap; }
  h1 { margin: 0 0 6px; font-size: 22px; color: #14532D; }
  p { line-height: 1.5; }
</style></head><body>
  <div class="head">
    <div>
      <h1>KrishiMitra AI — ${t('digitalReport')}${isReferenceMode ? ' (Reference Mode)' : ''}</h1>
      <div><strong>Team AGRONEXUS</strong> · Where Agriculture Meets Intelligence.</div>
      <div>Apni Fasal Ki Raksha Karo</div>
    </div>
    <img src="${logoUrl}" alt="KrishiMitra AI" style="height:56px;width:auto;" />
  </div>
  <div class="box">
    ${isReferenceMode ? `<p><strong>Mode:</strong> Reference Mode (Not an AI Model Prediction)</p>` : ''}
    ${profile.name ? `<p><strong>${t('farmerName')}:</strong> ${profile.name}</p>` : ''}
    <p><strong>${t('taskDate')}:</strong> ${new Date(scan.timestamp).toLocaleString()}</p>
    <p><strong>${isReferenceMode ? 'Crop' : t('cropName')}:</strong> ${scan.cropName}</p>
    ${isReferenceMode && scan.scientificName ? `<p><strong>Scientific Name:</strong> <em>${scan.scientificName}</em></p>` : ''}
    <p><strong>${isReferenceMode ? (scan.findingLabel || 'Reference Condition') : t('predictedDisease')}:</strong> ${diseaseTitle}</p>
    <p><strong>${t('healthStatus')}:</strong> ${statusLabel}</p>
    ${
      isReferenceMode
        ? `${scan.estimatedVisibleDamage ? `<p><strong>Estimated Visible Damage:</strong> ${scan.estimatedVisibleDamage}</p>` : ''}`
        : `<p><strong>${t('confidenceScore')}:</strong> ${scan.confidence !== null ? `${scan.confidence}%` : 'N/A'}</p>`
    }
  </div>
  ${
    imgHtml || gradHtml
      ? `<div class="box row">${imgHtml}${gradHtml}</div>`
      : ''
  }
  <div class="box">
    ${
      isReferenceMode
        ? `
          ${scan.symptoms?.length ? `<p><strong>Symptoms:</strong> ${scan.symptoms.join(' ')}</p>` : ''}
          ${scan.possibleCauses?.length ? `<p><strong>Possible Causes:</strong> ${scan.possibleCauses.join(' ')}</p>` : ''}
          ${scan.recommendations?.length ? `<p><strong>Recommendations:</strong> ${scan.recommendations.join(' ')}</p>` : ''}
          <p><strong>Note:</strong> ${scan.modelLimitations || ''}</p>
        `
        : `
          <p><strong>${t('preventionMeasures')}:</strong> ${preventionText}</p>
          <p><strong>${t('sprayAdvisory')}:</strong> ${advisoryText}</p>
          <p><strong>Limitations:</strong> ${scan.modelLimitations || t('gradcamNote')}</p>
          <p><em>${t('disclaimer')}</em></p>
        `
    }
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body></html>`);
    win.document.close();
  }

  async function handleCreateRecovery() {
    const newCase = {
      id: `rec-${Date.now()}`,
      cropName: scan.cropName,
      initialDisease: diseaseTitle,
      initialConfidence: scan.confidence,
      initialHealthy: scan.healthy,
      initialPhoto: scan.imageDataUrl || '',
      createdAt: new Date().toISOString(),
      entries: [
        {
          id: `ent-${Date.now()}`,
          date: new Date().toISOString().slice(0, 10),
          type: 'scan',
          notes: `${diseaseTitle} (${scan.confidence !== null ? `${scan.confidence}%` : 'N/A'})`,
          photo: scan.imageDataUrl || '',
        },
      ],
    };
    await saveRecoveryCase(newCase);
    await refreshRecoveryCases();
    setSavedCase(true);
    onCreatedRecovery?.();
  }

  return (
    <div className="panel creambg stack">
      <div className="between">
        <div className="row">
          <BrandLogo variant="icon" size="sm" />
          <h3 style={{ margin: 0 }}>{t('digitalReport')}</h3>
        </div>
        <Tag className="yellowbg">{isReferenceMode ? 'Reference Mode · Team AGRONEXUS' : 'Team AGRONEXUS'}</Tag>
      </div>

      <div style={{ fontSize: 13 }}>
        {profile.name && (
          <div>
            <strong>{t('farmerName')}:</strong> {profile.name}
          </div>
        )}
        <div>
          <strong>{t('taskDate')}:</strong> {new Date(scan.timestamp).toLocaleString()}
        </div>
        {isReferenceMode ? (
          <>
            <div>
              <strong>Crop:</strong> {scan.cropName}
              {scan.scientificName ? <> (<em>{scan.scientificName}</em>)</> : ''}
            </div>
            <div>
              <strong>{scan.findingLabel || 'Reference Finding'}:</strong> {diseaseTitle} ({statusLabel})
            </div>
            {scan.estimatedVisibleDamage && (
              <div>
                <strong>Estimated Visible Damage:</strong> {scan.estimatedVisibleDamage}
              </div>
            )}
            <div>
              <strong>Recommendations:</strong> {preventionText}
            </div>
          </>
        ) : (
          <>
            <div>
              <strong>{t('preventionMeasures')}:</strong> {preventionText}
            </div>
            <div>
              <strong>{t('sprayAdvisory')}:</strong> {advisoryText}
            </div>
          </>
        )}
        <div className="muted" style={{ marginTop: 6 }}>
          {scan.modelLimitations || t('gradcamNote')}
        </div>
      </div>

      <VoiceControls text={reportPlainText} label={t('listenReport')} />

      <div className="ctas">
        <button type="button" className="btn sm dark" onClick={handlePrintOrPdf}>
          <FileText size={14} />
          {t('downloadPdfReport')}
        </button>
        <button type="button" className="btn sm" onClick={handlePrintOrPdf}>
          <Printer size={14} />
          {t('printReport')}
        </button>
        <button
          type="button"
          className="btn sm yellow"
          onClick={() =>
            window.open(
              `https://wa.me/?text=${encodeURIComponent(reportPlainText)}`,
              '_blank',
              'noopener,noreferrer'
            )
          }
        >
          <Share2 size={14} />
          {t('whatsappShare')}
        </button>
        <button
          type="button"
          className="btn sm blue"
          onClick={() => {
            navigator.clipboard?.writeText(reportPlainText);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? t('copied') : t('copy')}
        </button>
        {!isReferenceMode && (
          <>
            <button
              type="button"
              className="btn sm lime"
              onClick={() => {
                record(scan);
                setSavedHist(true);
                onSavedHistory?.();
              }}
              disabled={savedHist}
            >
              <BookmarkPlus size={14} />
              {savedHist ? t('saved') : t('saveToHistory')}
            </button>
            <button
              type="button"
              className="btn sm pink"
              onClick={handleCreateRecovery}
              disabled={savedCase}
            >
              <HeartPulse size={14} />
              {savedCase ? t('saved') : t('createRecoveryCase')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

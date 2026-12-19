/**
 * PDF Insight Report Generator (Module 8: Exportable Insight Report PDF)
 * Uses pdfkit to stream a clean, formatted report directly to the HTTP response.
 */
const PDFDocument = require('pdfkit');

function writeSectionTitle(doc, title) {
  if (doc.y > 690) doc.addPage();
  doc.moveDown(0.9);
  doc.fontSize(13).fillColor('#4F46E5').font('Helvetica-Bold').text(title);
  doc.moveTo(doc.page.margins.left, doc.y + 2)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
    .strokeColor('#E2E8F0')
    .lineWidth(1)
    .stroke();
  doc.moveDown(0.5);
  doc.font('Helvetica').fontSize(10).fillColor('#1E293B');
}

function generateIdeaReportPDF(idea, res) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });
  const safeName = String(idea.title || 'sparksphere-report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 50);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="sparksphere-${safeName}.pdf"`);
  doc.pipe(res);

  // Header Banner
  doc.rect(0, 0, doc.page.width, 96).fill('#0F172A');
  doc.fontSize(10).fillColor('#F59E0B').font('Helvetica-Bold').text('SPARKSPHERE · AI INNOVATION INSIGHT REPORT', 50, 26);
  doc.fontSize(20).fillColor('#FFFFFF').font('Helvetica-Bold').text(idea.title, 50, 44, { width: doc.page.width - 100 });
  doc.y = 114;

  // Meta bar
  doc.fontSize(9.5).fillColor('#475569').font('Helvetica');
  doc.text(`Category: ${idea.category}    |    Status: ${idea.status}    |    Owner: ${idea.owner?.name || 'Student'}`);
  doc.text(`Generated: ${new Date().toLocaleString()}    |    Tags: ${(idea.tags || []).join(', ') || 'None'}`);

  // Overview
  writeSectionTitle(doc, '1. Innovation Overview');
  doc.font('Helvetica-Bold').text('Problem Statement');
  doc.font('Helvetica').text(idea.problemStatement || 'N/A');
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').text('Description');
  doc.font('Helvetica').text(idea.description || 'N/A');
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').text('Expected Impact');
  doc.font('Helvetica').text(idea.expectedImpact || 'N/A');

  // Evaluation Scores
  if (idea.evaluation?.overallScore !== null && idea.evaluation?.overallScore !== undefined) {
    writeSectionTitle(doc, '2. AI Evaluation Scorecard');
    doc.font('Helvetica-Bold').text(
      `Overall: ${idea.evaluation.overallScore}/10   |   Novelty: ${idea.evaluation.noveltyScore}/10   |   Feasibility: ${idea.evaluation.feasibilityScore}/10   |   Impact: ${idea.evaluation.impactScore}/10`
    );
    doc.moveDown(0.4);
    doc.font('Helvetica');
    if (idea.evaluation.reasoning?.novelty) doc.text(`• Novelty: ${idea.evaluation.reasoning.novelty}`);
    if (idea.evaluation.reasoning?.feasibility) doc.text(`• Feasibility: ${idea.evaluation.reasoning.feasibility}`);
    if (idea.evaluation.reasoning?.impact) doc.text(`• Impact: ${idea.evaluation.reasoning.impact}`);

    if (idea.evaluation.suggestions?.length) {
      doc.moveDown(0.4);
      doc.font('Helvetica-Bold').text('Improvement Suggestions:');
      doc.font('Helvetica');
      idea.evaluation.suggestions.forEach((s, idx) => doc.text(`${idx + 1}. ${s}`));
    }

    if (idea.evaluation.similarIdeas?.length) {
      doc.moveDown(0.4);
      doc.font('Helvetica-Bold').text('Top Similar Ideas:');
      doc.font('Helvetica');
      idea.evaluation.similarIdeas.forEach((s) => doc.text(`• ${s.title} (${s.category}) — ${s.similarity}% similarity`));
    }
  }

  // AI Insights
  if (idea.aiInsights?.generatedAt) {
    writeSectionTitle(doc, '3. AI Research Synthesis');
    if (idea.aiInsights.keyPoints?.length) {
      doc.font('Helvetica-Bold').text('Key Points');
      doc.font('Helvetica');
      idea.aiInsights.keyPoints.forEach((p) => doc.text(`• ${p}`));
      doc.moveDown(0.35);
    }
    if (idea.aiInsights.trends?.length) {
      doc.font('Helvetica-Bold').text('Common Trends');
      doc.font('Helvetica');
      idea.aiInsights.trends.forEach((t) => doc.text(`• ${t}`));
      doc.moveDown(0.35);
    }
    if (idea.aiInsights.gaps?.length) {
      doc.font('Helvetica-Bold').text('Research Gaps & Opportunities');
      doc.font('Helvetica');
      idea.aiInsights.gaps.forEach((g) => doc.text(`• ${g}`));
      doc.moveDown(0.35);
    }
    if (idea.aiInsights.summaries?.length) {
      doc.font('Helvetica-Bold').text('Source Summaries (3-line)');
      doc.font('Helvetica');
      idea.aiInsights.summaries.slice(0, 8).forEach((s) => {
        if (doc.y > 700) doc.addPage();
        doc.moveDown(0.25);
        doc.font('Helvetica-Bold').fillColor('#0F172A').text(`${s.title} [${s.sourceType}]`);
        doc.font('Helvetica').fillColor('#334155').text(s.summary.replace(/\n+/g, ' '));
      });
    }
  }

  // Recommended Resources
  if (idea.recommendedResources?.items?.length) {
    writeSectionTitle(doc, '4. Optimized Resource Recommendations');
    doc.fontSize(9).fillColor('#64748B').text('Weighted Scoring: Relevance 40% · Cost 30% · Ease of Use 20% · Community Support 10%');
    doc.moveDown(0.35).fontSize(9.5).fillColor('#1E293B');
    idea.recommendedResources.items.slice(0, 8).forEach((r, idx) => {
      if (doc.y > 710) doc.addPage();
      doc.font('Helvetica-Bold').text(`${idx + 1}. ${r.name} — ${r.type} (${r.costTier.toUpperCase()}) · Score: ${r.score}/100`);
      doc.font('Helvetica').fillColor('#475569').text(r.reason);
      doc.fillColor('#1E293B').moveDown(0.2);
    });
  }

  // Saved Sources List
  if (idea.savedSources?.length) {
    writeSectionTitle(doc, `5. Collected Research Sources (${idea.savedSources.length})`);
    doc.fontSize(9);
    idea.savedSources.slice(0, 12).forEach((s, idx) => {
      if (doc.y > 720) doc.addPage();
      doc.font('Helvetica-Bold').text(`${idx + 1}. ${s.title} (${s.provider || s.sourceType})`);
      doc.font('Helvetica').fillColor('#4F46E5').text(s.link, { link: s.link, underline: true });
      doc.fillColor('#1E293B').moveDown(0.15);
    });
  }

  doc.end();
}

module.exports = { generateIdeaReportPDF };

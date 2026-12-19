/**
 * Supabase Seed Script for SparkSphere
 * Run AFTER executing backend/supabase/schema.sql in Supabase SQL Editor
 * and setting SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in backend/.env.
 *
 * Usage: npm run seed
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { getSupabase, connectSupabase } = require('../config/supabase');
const { localHashedEmbedding, buildIdeaEmbeddingText, cosineSimilarity } = require('../services/embeddingService');

const daysAgoIso = (d) => new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString();

async function seed() {
  await connectSupabase();
  const sb = getSupabase();

  console.log('[Seed] Clearing existing SparkSphere rows...');
  await sb.from('api_metrics').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('audit_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('notifications').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('join_requests').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('mentor_feedback').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('comments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('ideas').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  await sb.from('users').delete().neq('id', '00000000-0000-0000-0000-000000000000');

  const passwordHash = await bcrypt.hash('Password123!', 10);

  console.log('[Seed] Creating demo users...');
  const { data: users, error: userErr } = await sb
    .from('users')
    .insert([
      {
        name: 'Aarav Mehta',
        email: 'student@sparksphere.edu',
        password_hash: passwordHash,
        role: 'student',
        college: 'National Institute of Technology',
        skills: ['React', 'Node.js', 'Python', 'Machine Learning', 'PostgreSQL'],
        interests: ['AI / Machine Learning', 'EdTech', 'CleanTech & Sustainability'],
        bio: 'Final-year CS student building accessible AI tools for education and climate action.',
        avatar_color: '#4F46E5',
      },
      {
        name: 'Priya Nair',
        email: 'priya@sparksphere.edu',
        password_hash: passwordHash,
        role: 'student',
        college: 'National Institute of Technology',
        skills: ['PyTorch', 'FastAPI', 'Computer Vision', 'IoT', 'ESP32'],
        interests: ['HealthTech', 'IoT & Embedded Systems', 'AI / Machine Learning'],
        bio: 'Interested in low-cost edge AI diagnostics and embedded sensor systems.',
        avatar_color: '#0EA5E9',
      },
      {
        name: 'Rohan Kapoor',
        email: 'rohan@sparksphere.edu',
        password_hash: passwordHash,
        role: 'student',
        college: 'State Engineering College',
        skills: ['Figma', 'React', 'TypeScript', 'Data Analytics', 'SQL'],
        interests: ['FinTech', 'Web & Mobile Development', 'Data Science & Analytics'],
        bio: 'Product-focused developer passionate about UX research and financial literacy apps.',
        avatar_color: '#10B981',
      },
      {
        name: 'Dr. Kavita Sharma',
        email: 'mentor@sparksphere.edu',
        password_hash: passwordHash,
        role: 'mentor',
        college: 'SparkSphere Faculty Lab',
        skills: ['System Architecture', 'AI Research', 'Product Strategy', 'Grant Writing'],
        interests: ['AI / Machine Learning', 'HealthTech', 'CleanTech & Sustainability'],
        bio: 'Associate Professor mentoring student innovation teams from problem validation to pilot.',
        avatar_color: '#F59E0B',
      },
      {
        name: 'Vikram Deshmukh',
        email: 'admin@sparksphere.edu',
        password_hash: passwordHash,
        role: 'admin',
        college: 'SparkSphere Platform Operations',
        skills: ['Platform Governance', 'Cloud Ops', 'Security'],
        interests: ['Cybersecurity', 'Cloud & DevOps'],
        bio: 'SparkSphere platform administrator overseeing quality, moderation, and reliability.',
        avatar_color: '#8B5CF6',
      },
    ])
    .select('*');

  if (userErr) throw userErr;
  const byEmail = Object.fromEntries(users.map((u) => [u.email, u]));
  const aarav = byEmail['student@sparksphere.edu'];
  const priya = byEmail['priya@sparksphere.edu'];
  const rohan = byEmail['rohan@sparksphere.edu'];
  const mentor = byEmail['mentor@sparksphere.edu'];
  const admin = byEmail['admin@sparksphere.edu'];

  const rawIdeas = [
    {
      title: 'SolarGrid Micro — AI Campus Energy Optimizer',
      description: 'An IoT + machine learning platform that predicts rooftop solar generation and hostel/lab load demand in 15-minute intervals, automatically recommending peak-shaving schedules to cut campus electricity bills by 20%.',
      category: 'CleanTech & Sustainability',
      tags: ['solar', 'iot', 'forecasting', 'energy', 'esp32', 'python'],
      problem_statement: 'Universities lose significant renewable energy potential due to uncoordinated HVAC loads and missing short-term solar forecasts.',
      expected_impact: 'Reduce campus grid peak demand by 18–22% and save an estimated $15,000+ annually per medium-sized academic block.',
      status: 'In Progress',
      owner_id: aarav.id,
      team_member_ids: [priya.id],
      assigned_mentor_id: mentor.id,
      team_size: 3,
      budget_usd: 120,
      created_at: daysAgoIso(12),
      saved_sources: [
        {
          _id: crypto.randomUUID(),
          externalId: 'arxiv-solar-1',
          title: 'Short-Term Solar Irradiance Forecasting Using Lightweight LSTM Networks',
          sourceType: 'paper',
          provider: 'arXiv',
          link: 'https://arxiv.org/abs/2304.01234',
          description: 'Demonstrates accurate 15-minute rooftop solar power forecasting on edge hardware with low memory footprint.',
          authors: ['J. Lin', 'M. Patel'],
          date: '2024-03-14',
        },
        {
          _id: crypto.randomUUID(),
          externalId: 'gh-energy-1',
          title: 'open-energy-monitor/emoncms',
          sourceType: 'github',
          provider: 'GitHub',
          link: 'https://github.com/emoncms/emoncms',
          description: 'Open-source web application for processing, logging, and visualizing energy, temperature, and smart-grid data.',
          authors: ['open-energy-monitor'],
          date: '2025-11-02',
        },
      ],
      ai_insights: {
        summaries: [
          {
            title: 'Short-Term Solar Irradiance Forecasting Using Lightweight LSTM Networks',
            sourceType: 'paper',
            link: 'https://arxiv.org/abs/2304.01234',
            summary: 'Introduces a compact LSTM architecture optimized for 15-minute solar generation forecasting.\nAchieves strong RMSE reduction compared to baseline persistence models on edge hardware.\nDirectly supports your campus load-balancing controller with low compute overhead.',
          },
          {
            title: 'open-energy-monitor/emoncms',
            sourceType: 'github',
            link: 'https://github.com/emoncms/emoncms',
            summary: 'Provides an extensible open-source pipeline for ingesting and visualizing smart meter streams.\nSupports MQTT brokers and time-series dashboards out of the box.\nReduces backend boilerplate so your team can prioritize forecasting and alerts.',
          },
        ],
        keyPoints: [
          'Edge-friendly LSTM models handle 15-minute irradiance swings efficiently.',
          'MQTT telemetry combined with open dashboards drastically cuts prototype setup time.',
          'Combining weather API feeds with historical meter logs raises forecast reliability.',
        ],
        trends: [
          'Convergence of low-cost ESP32 meters with cloud/edge AI forecasting.',
          'Open-source energy telemetry stacks replacing costly proprietary BMS suites.',
        ],
        gaps: [
          'Few campus-ready templates pair forecasting directly with actionable hostel alerts.',
          'Limited low-budget benchmark datasets capturing tropical monsoon variability.',
        ],
        provider: 'heuristic-fallback',
        model: 'sparksphere-heuristic-v1',
        generatedAt: daysAgoIso(5),
        isFallback: true,
      },
      evaluation: {
        noveltyScore: 7.8,
        feasibilityScore: 8.4,
        impactScore: 9.0,
        overallScore: 8.4,
        reasoning: {
          novelty: 'Strong applied combination of lightweight forecasting with campus-scale scheduling recommendations.',
          feasibility: 'Realistic MVP using ESP32 sensors, MQTT, Supabase, and free weather APIs under $150.',
          impact: 'Clear financial savings and measurable carbon reduction transferable across campuses.',
        },
        suggestions: [
          'Run a 2-week shadow simulation on one hostel meter before integrating automated relays.',
          'Incorporate OpenWeather cloud-cover forecasts as exogenous model features.',
          'Display projected cost savings in dollars/kWh on a facility manager dashboard.',
          'Publish anonymized campus load profiles to strengthen research credibility.',
          'Add anomaly alerts for sudden inverter drops or faulty panels.',
        ],
        provider: 'heuristic-fallback',
        model: 'sparksphere-heuristic-v1',
        evaluatedAt: daysAgoIso(4),
        isFallback: true,
      },
      recommended_resources: {
        items: [
          {
            name: 'MQTT + Mosquitto Broker',
            type: 'IoT Protocol',
            costTier: 'free',
            estimatedCostUsd: 0,
            link: 'https://mosquitto.org',
            score: 91.2,
            breakdown: { relevance: 94, cost: 100, easeOfUse: 82, communitySupport: 90 },
            reason: 'Lightweight pub/sub broker tailored for real-time ESP32 energy telemetry at zero licensing cost.',
          },
          {
            name: 'NASA Earthdata / OpenWeather',
            type: 'Dataset',
            costTier: 'freemium',
            estimatedCostUsd: 0,
            link: 'https://earthdata.nasa.gov',
            score: 88.7,
            breakdown: { relevance: 90, cost: 92, easeOfUse: 83, communitySupport: 89 },
            reason: 'Supplies free irradiance and weather forecasts essential for accurate 15-minute solar predictions.',
          },
        ],
        teamSize: 3,
        budgetFilter: 'all',
        maxBudgetUsd: 120,
        generatedAt: daysAgoIso(4),
        isFallback: true,
      },
    },
    {
      title: 'MedTriage Pocket — Rural Clinic Symptom Assistant',
      description: 'A multilingual offline-first mobile triage assistant that guides rural community health workers through structured symptom screening and flags high-risk maternal or respiratory cases for tele-consultation.',
      category: 'HealthTech',
      tags: ['health', 'nlp', 'multilingual', 'offline', 'mobile', 'triage'],
      problem_statement: 'Overburdened primary health clinics in rural districts lack fast, standardized risk-stratification tools during high patient inflow.',
      expected_impact: 'Cut average triage wait time by 35% and improve early escalation of critical cases across rural clinics.',
      status: 'Under Review',
      owner_id: priya.id,
      assigned_mentor_id: mentor.id,
      team_size: 3,
      budget_usd: 50,
      created_at: daysAgoIso(28),
      evaluation: {
        noveltyScore: 8.2,
        feasibilityScore: 7.5,
        impactScore: 9.4,
        overallScore: 8.4,
        reasoning: {
          novelty: 'Offline-first multilingual decision tree blended with AI summarization fills a clear rural care gap.',
          feasibility: 'Achievable via React PWA, IndexedDB offline cache, and clinician-reviewed protocols.',
          impact: 'Transformative potential for underserved communities when paired with clear clinical guardrails.',
        },
        suggestions: [
          'Keep final clinical decisions strictly rule-based and human-verified.',
          'Add voice input for regional languages to accelerate clinic intake.',
          'Partner with a local physician to validate your triage protocol matrix.',
          'Benchmark sync resilience under intermittent 2G/3G connectivity.',
          'Document patient data encryption and anonymization workflows thoroughly.',
        ],
        provider: 'heuristic-fallback',
        model: 'sparksphere-heuristic-v1',
        evaluatedAt: daysAgoIso(20),
        isFallback: true,
      },
    },
    {
      title: 'StudyPulse — Adaptive Peer-Tutoring & Concept Graph',
      description: 'An EdTech platform mapping university course syllabi into interactive knowledge graphs, diagnosing quiz misconceptions, and automatically pairing students with peer tutors who mastered the prerequisite node.',
      category: 'EdTech',
      tags: ['education', 'knowledge-graph', 'react', 'ai', 'tutoring', 'nlp'],
      problem_statement: 'Generic LMS portals track grades but fail to diagnose prerequisite concept gaps or match struggling students with peer mentors.',
      expected_impact: 'Improve exam pass rates by 15% and boost peer-learning participation across introductory STEM courses.',
      status: 'Submitted',
      owner_id: aarav.id,
      assigned_mentor_id: mentor.id,
      team_size: 2,
      budget_usd: 0,
      created_at: daysAgoIso(45),
      evaluation: {
        noveltyScore: 7.4,
        feasibilityScore: 8.9,
        impactScore: 8.3,
        overallScore: 8.2,
        reasoning: {
          novelty: 'Combining prerequisite concept graphs with automated peer matching adds practical novelty.',
          feasibility: 'Pure software stack (React, Express, Supabase) can ship an MVP in 6–8 weeks at zero cost.',
          impact: 'Directly usable by university departments and student coding clubs.',
        },
        suggestions: [
          'Start with one high-demand course such as Data Structures & Algorithms.',
          'Visualize prerequisite mastery cleanly with color-coded graph nodes.',
          'Add quick 3-question micro-checks to keep diagnostic friction low.',
          'Reward peer tutors with verifiable badges or service-hour logs.',
          'Measure before-and-after quiz scores across a pilot cohort.',
        ],
        provider: 'heuristic-fallback',
        model: 'sparksphere-heuristic-v1',
        evaluatedAt: daysAgoIso(39),
        isFallback: true,
      },
    },
    {
      title: 'FinBuddy — AI Micro-Budget Coach for College Students',
      description: 'Privacy-friendly student budgeting companion that parses uploaded bank CSVs, identifies recurring subscription leaks, and sends smart weekly spending goals tied to semester allowances.',
      category: 'FinTech',
      tags: ['fintech', 'budget', 'analytics', 'react', 'students', 'csv'],
      problem_statement: 'First-year students frequently overspend irregular semester allowances due to lack of actionable cash-flow visibility.',
      expected_impact: 'Help students save an average of 12–18% per semester while building lifelong budgeting habits.',
      status: 'Completed',
      owner_id: rohan.id,
      team_size: 2,
      budget_usd: 0,
      created_at: daysAgoIso(72),
      evaluation: {
        noveltyScore: 6.8,
        feasibilityScore: 9.2,
        impactScore: 7.9,
        overallScore: 8.0,
        reasoning: {
          novelty: 'Tailored around semester allowance cycles and CSV-first privacy rather than full bank linking.',
          feasibility: 'Very high feasibility with zero API fees using local CSV parsing and Recharts.',
          impact: 'Strong everyday value for campus students managing tight budgets.',
        },
        suggestions: [
          'Add multi-currency support for international students.',
          'Introduce split-bill reminders for hostel roommates.',
          'Provide downloadable semester summary reports.',
          'Use anomaly detection to highlight unexpected merchant charges.',
          'Add gamified weekly savings streaks.',
        ],
        provider: 'heuristic-fallback',
        model: 'sparksphere-heuristic-v1',
        evaluatedAt: daysAgoIso(60),
        isFallback: true,
      },
    },
    {
      title: 'PhishGuard Browser — Real-Time URL & Prompt-Injection Shield',
      description: 'Lightweight browser extension combining URL lexical heuristics with explainable AI warnings to protect students from scholarship scams, credential phishing, and malicious QR links.',
      category: 'Cybersecurity',
      tags: ['security', 'phishing', 'extension', 'ai', 'privacy'],
      problem_statement: 'Students are heavily targeted by fake internship emails and QR phishing links that bypass basic email filters.',
      expected_impact: 'Block suspicious links prior to credential entry and educate users with plain-English risk explanations.',
      status: 'In Progress',
      owner_id: rohan.id,
      team_size: 2,
      budget_usd: 0,
      created_at: daysAgoIso(95),
      evaluation: {
        noveltyScore: 7.6,
        feasibilityScore: 8.1,
        impactScore: 8.4,
        overallScore: 8.0,
        reasoning: {
          novelty: 'Explainable plain-language warnings tailored specifically to student scam patterns stand out.',
          feasibility: 'Extension architecture runs efficiently with client-side lexical checks plus optional API scoring.',
          impact: 'High immediate utility for campus IT security and student safety.',
        },
        suggestions: [
          'Benchmark false-positive rates on top 1,000 benign university websites.',
          'Support QR-code preview scanning before redirect.',
          'Keep raw browsing history completely local for privacy trust.',
          'Publish an anonymized community threat feed.',
          'Add a one-click report-to-campus-IT button.',
        ],
        provider: 'heuristic-fallback',
        model: 'sparksphere-heuristic-v1',
        evaluatedAt: daysAgoIso(88),
        isFallback: true,
      },
    },
  ];

  console.log('[Seed] Creating innovation ideas with embeddings...');
  const insertedIdeas = [];
  for (const raw of rawIdeas) {
    const ownerName = users.find((u) => u.id === raw.owner_id)?.name || 'Student';
    const embedding = localHashedEmbedding(
      buildIdeaEmbeddingText({
        title: raw.title,
        category: raw.category,
        tags: raw.tags,
        problemStatement: raw.problem_statement,
        description: raw.description,
        expectedImpact: raw.expected_impact,
      })
    );

    const statusHistory = [
      {
        status: 'Draft',
        changedBy: raw.owner_id,
        changedByName: ownerName,
        note: 'Initial idea draft created',
        changedAt: raw.created_at,
      },
      ...(raw.status !== 'Draft'
        ? [
            {
              status: raw.status,
              changedBy: mentor.id,
              changedByName: mentor.name,
              note: `Progressed to ${raw.status}`,
              changedAt: daysAgoIso(2),
            },
          ]
        : []),
    ];

    const { data: created, error } = await sb
      .from('ideas')
      .insert({ ...raw, embedding, status_history: statusHistory })
      .select('*')
      .single();

    if (error) throw error;
    insertedIdeas.push(created);
  }

  // Compute real top similarIdeas links via cosine similarity
  for (const idea of insertedIdeas) {
    const sims = insertedIdeas
      .filter((o) => o.id !== idea.id)
      .map((o) => ({
        ideaId: o.id,
        title: o.title,
        category: o.category,
        similarity: Number((cosineSimilarity(idea.embedding, o.embedding) * 100).toFixed(1)),
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 5);

    await sb
      .from('ideas')
      .update({ evaluation: { ...(idea.evaluation || {}), similarIdeas: sims } })
      .eq('id', idea.id);
  }

  await sb.from('comments').insert([
    {
      idea_id: insertedIdeas[0].id,
      author_id: mentor.id,
      content: 'Great problem framing! Focus on collecting 14 days of clean meter logs from one building first so your baseline RMSE is trustworthy.',
    },
    {
      idea_id: insertedIdeas[0].id,
      author_id: priya.id,
      content: 'I have calibrated the ESP32 current clamp node — MQTT messages are arriving smoothly every 30 seconds.',
    },
    {
      idea_id: insertedIdeas[2].id,
      author_id: rohan.id,
      content: 'Would love to help design the interactive concept graph UX! Happy to join as frontend collaborator.',
    },
  ]);

  await sb.from('mentor_feedback').insert({
    idea_id: insertedIdeas[0].id,
    mentor_id: mentor.id,
    rating: 5,
    remarks: 'Strong technical depth and immediate campus value. The integration between low-cost hardware telemetry and actionable scheduling insights is well thought out.',
    strengths: ['Clear measurable ROI', 'Low-cost open-source hardware stack', 'Well-documented research sources'],
    improvements: ['Include monsoon cloud-cover fallback logic', 'Define maintenance alert escalation flow'],
  });
  await sb.from('ideas').update({ mentor_rating_avg: 5, mentor_feedback_count: 1 }).eq('id', insertedIdeas[0].id);

  await sb.from('join_requests').insert({
    idea_id: insertedIdeas[2].id,
    requester_id: rohan.id,
    type: 'request',
    message: 'I love EdTech UX and can build the interactive concept graph and quiz flow in React!',
    status: 'pending',
  });

  await sb.from('notifications').insert([
    {
      recipient_id: aarav.id,
      sender_id: mentor.id,
      type: 'mentor_feedback',
      title: 'Mentor Feedback (5/5)',
      message: 'Dr. Kavita Sharma left feedback on "SolarGrid Micro — AI Campus Energy Optimizer".',
      link: `/ideas/${insertedIdeas[0].id}`,
    },
    {
      recipient_id: aarav.id,
      sender_id: rohan.id,
      type: 'join_request',
      title: 'New Team Join Request',
      message: 'Rohan Kapoor requested to join "StudyPulse — Adaptive Peer-Tutoring & Concept Graph".',
      link: `/ideas/${insertedIdeas[2].id}`,
    },
    {
      recipient_id: mentor.id,
      sender_id: priya.id,
      type: 'mentor_assigned',
      title: 'Pending Mentor Review',
      message: 'MedTriage Pocket — Rural Clinic Symptom Assistant is awaiting your feedback.',
      link: `/ideas/${insertedIdeas[1].id}`,
    },
  ]);

  await sb.from('audit_logs').insert([
    { actor_id: admin.id, actor_name: admin.name, actor_role: 'admin', action: 'system.seed', target_type: 'System', details: 'Initialized SparkSphere Supabase demo dataset' },
    { actor_id: aarav.id, actor_name: aarav.name, actor_role: 'student', action: 'idea.create', target_type: 'Idea', target_id: insertedIdeas[0].id, details: `Created idea "${insertedIdeas[0].title}"` },
    { actor_id: mentor.id, actor_name: mentor.name, actor_role: 'mentor', action: 'ai.evaluation_generated', target_type: 'Idea', target_id: insertedIdeas[0].id, details: 'Reviewed AI scorecard (8.4/10)' },
  ]);

  await sb.from('api_metrics').insert([
    { kind: 'api_request', method: 'GET', path: '/api/ideas', status_code: 200, duration_ms: 42 },
    { kind: 'api_request', method: 'GET', path: '/api/dashboard', status_code: 200, duration_ms: 68 },
    { kind: 'ai_call', operation: 'generate_insights', provider: 'heuristic-fallback', model: 'sparksphere-heuristic-v1', duration_ms: 12, estimated_tokens: 840, is_fallback: true },
    { kind: 'ai_call', operation: 'evaluate_idea', provider: 'heuristic-fallback', model: 'sparksphere-heuristic-v1', duration_ms: 18, estimated_tokens: 690, is_fallback: true },
  ]);

  console.log('\n[Seed] ✅ SparkSphere Supabase database seeded successfully!');
  console.log('Demo Accounts (password for all: Password123!):');
  console.log('  • Student : student@sparksphere.edu');
  console.log('  • Student : priya@sparksphere.edu');
  console.log('  • Student : rohan@sparksphere.edu');
  console.log('  • Mentor  : mentor@sparksphere.edu');
  console.log('  • Admin   : admin@sparksphere.edu');
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});

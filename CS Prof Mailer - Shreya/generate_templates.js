/**
 * Per-professor customized cold-email generator for Shreya Sunil Kale.
 *
 * Strategy:
 *   1. Detect topics from the professor's research description via keyword regexes.
 *   2. Score Shreya's experience "snippets" against those topics; pick the top 3
 *      most relevant bullets, falling back to a generic-but-strong pool when needed.
 *   3. Pick a research-grounded "connection" sentence and a tailored
 *      "how I can contribute" paragraph based on the dominant topic.
 *
 * If a research description is too sparse to match anything, the generic fallback
 * still produces a coherent, on-brand email.
 */

const fs = require('fs');

const faculty = JSON.parse(fs.readFileSync('./data/faculty.json', 'utf8'));

// ─── Topic detectors ────────────────────────────────────────────────────────
const TOPIC_PATTERNS = {
  MALWARE_RE: /\b(malware|virus|reverse[- ]?engineer|exploit|fuzz|binary analysis|payload|dynamic analysis|static analysis|attack)\b/i,
  NETSEC: /\b(network security|telco|5g|access control|authentic|blockchain|cryptograph|digital forensics|vehicle security|sensor network|wireless security|wireless communic)\b/i,
  SYSSEC: /\b(systems security|cyber-physical|trustworthy ai|confidential|enclave|cloud security|adversarial|differential privacy|secur)\b/i,
  LLM_NLP: /\b(llm|language model|natural language|nlp|knowledge representation|reasoning|instruction tuning|semantic|symbolic|narrative)\b/i,
  RAG: /\b(retriev|grounding|hallucinat|verification|provenance|abstent|rag\b)\b/i,
  AGENT: /\b(agent|autonomous|tool[- ]?use|planning|llm agent)\b/i,
  VISION: /\b(vision|image|video|visual|perception|photography|optical)\b/i,
  ROBOTICS: /\b(robot|manipulation|embodied|motor skill|grasp|locomotion)\b/i,
  HRI: /\b(human[- ]?robot|hri\b|demonstration|teleoperation)\b/i,
  AR_VR: /\b(augmented reality|virtual reality|extended reality|\bar\b|\bvr\b|\bxr\b)\b/i,
  HCI: /\b(hci\b|human[- ]?computer|interact|user interface|user experience|ux\b|ui\b|dashboard)\b/i,
  DATAVIZ: /\b(visualization|visual analytics|data storytelling)\b/i,
  DISTSYS: /\b(distributed|cloud comput|microservice|fault tolerance|consensus|cluster|kubernetes|parallel)\b/i,
  DB_DATA: /\b(database|query processing|data mining|big data|data integration|stream|graph mining|knowledge graph|data system)\b/i,
  NETWORKS: /\b(network|protocol|iot\b|wireless|sensor|telecom|resource allocation)\b/i,
  HARDWARE: /\b(hardware|computer architecture|fpga|chip|silicon|compiler|embedded|low[- ]?power|hardware-software)\b/i,
  ALGO_THEORY: /\b(theory|complexity|optimization|graph theory|approximation algorithm)\b/i,
  HEALTH_BIO: /\b(health|medical|clinical|biolog|bioinformat|genomic|disease|pharma)\b/i,
  EDUCATION: /\b(education|teaching|pedagog|instructional|literacy|curricul|learning environment)\b/i,
  ML_GENERAL: /\b(machine learning|deep learning|neural|neuro[- ]?symbolic|generativ|diffusion|gan\b|transformer|reinforcement|representation learning|trustworthy ml|adversarial ai)\b/i,
  CAUSAL: /\b(causal|causality|inference)\b/i,
  ENV_SUSTAIN: /\b(environment|sustainab|climate|urban)\b/i,
  GAMES_SIM: /\b(game|gaming|simulation|virtual world)\b/i,
  PROGLANG: /\b(programming language|compiler|type system|formal method)\b/i,
  ML_SERVING: /\b(model serving|systems for ml|ml systems|inference)\b/i,
};

// Implications: detecting one topic often implies another.
const IMPLICATIONS = {
  RAG: ['LLM_NLP', 'ML_GENERAL'],
  AGENT: ['LLM_NLP', 'ML_GENERAL'],
  LLM_NLP: ['ML_GENERAL'],
  ROBOTICS: ['VISION'],
  HRI: ['ROBOTICS', 'HCI'],
  CV: ['VISION'],
  MALWARE_RE: ['SYSSEC'],
  NETSEC: ['SYSSEC'],
  ML_SERVING: ['DISTSYS', 'ML_GENERAL'],
  AR_VR: ['VISION', 'HCI'],
  DATAVIZ: ['HCI'],
};

function detectTopics(research) {
  const found = new Set();
  for (const [topic, pattern] of Object.entries(TOPIC_PATTERNS)) {
    if (pattern.test(research)) found.add(topic);
  }
  // Apply implications
  let changed = true;
  while (changed) {
    changed = false;
    for (const [src, dsts] of Object.entries(IMPLICATIONS)) {
      if (found.has(src)) {
        for (const d of dsts) {
          if (!found.has(d)) {
            found.add(d);
            changed = true;
          }
        }
      }
    }
  }
  return [...found];
}

// ─── Experience snippets (Shreya's resume, distilled) ───────────────────────
// Higher score for primaryTopics; lower for secondary. Fallback snippets have neither
// and are only used to fill empty slots so an email always has 3 bullets.
const SNIPPETS = [
  {
    key: 'malware_pipeline',
    primaryTopics: ['MALWARE_RE'],
    secondaryTopics: ['SYSSEC', 'ML_GENERAL'],
    bullet: `<li><strong>Production Malware Analysis at Scale:</strong> Designed and automated a malware analysis pipeline at LTIMindtree processing 5K+ executables daily using ML-based static analysis - reducing false positives by 60% and triage time by 40%.</li>`,
  },
  {
    key: 'reverse_engineering',
    primaryTopics: ['MALWARE_RE'],
    secondaryTopics: ['HARDWARE', 'SYSSEC'],
    bullet: `<li><strong>Binary Reverse Engineering:</strong> Performed RE and root-cause analysis on 300+ .NET/MSIL samples using x64dbg, OllyDbg, DnSpy, and Wireshark - generating zero-day signatures aligned with MITRE ATT&CK.</li>`,
  },
  {
    key: 'microservice_threat',
    primaryTopics: ['NETSEC', 'SYSSEC'],
    secondaryTopics: ['DISTSYS', 'MALWARE_RE'],
    bullet: `<li><strong>Microservice Threat Classification:</strong> Built modular microservice classification for PE and PUA/UWS files integrated with Microsoft Defender - boosting real-time detection coverage and cutting manual updates by 25%.</li>`,
  },
  {
    key: 'ml_for_security',
    primaryTopics: ['MALWARE_RE'],
    secondaryTopics: ['SYSSEC', 'NETSEC'],
    bullet: `<li><strong>ML for Cyber Defense:</strong> Combined ML with security operations - ML-based static analysis on 5K+ executables/day cut false positives by 60% with operational throughput preserved.</li>`,
  },
  {
    key: 'pack_verify_rag',
    primaryTopics: ['RAG', 'LLM_NLP'],
    secondaryTopics: ['ML_GENERAL', 'AGENT', 'HEALTH_BIO'],
    bullet: `<li><strong>Trustworthy LLMs &amp; Multimodal RAG:</strong> Built 'Pack-and-Verify' - a token-budgeted multimodal RAG system for academic PDFs with diversity-aware evidence packing and explicit verification + abstention layers - achieving +4.5% QA accuracy at 40% token compression.</li>`,
  },
  {
    key: 'kr_coursework',
    primaryTopics: ['LLM_NLP', 'ALGO_THEORY'],
    secondaryTopics: ['AGENT', 'ML_GENERAL'],
    bullet: `<li><strong>Knowledge Representation &amp; ML Foundations:</strong> Currently completing graduate coursework in Knowledge Representation &amp; Reasoning, Statistical ML, and NLP at ASU - pairing applied LLM/RAG work with formal reasoning theory.</li>`,
  },
  {
    key: 'pose_estimation',
    primaryTopics: ['VISION', 'ROBOTICS', 'HRI'],
    secondaryTopics: ['ML_GENERAL', 'HCI', 'AR_VR'],
    bullet: `<li><strong>Real-time Pose Estimation:</strong> Built a yoga pose estimation system using TensorFlow, OpenCV, and KeyPoint detection - 92% accuracy across 10+ poses with sub-100ms inference for mobile deployment.</li>`,
  },
  {
    key: 'cnn_image',
    primaryTopics: ['VISION'],
    secondaryTopics: ['ML_GENERAL', 'HEALTH_BIO'],
    bullet: `<li><strong>CNN Image Pipelines:</strong> Applied CNNs for image processing and skeletal tracking with augmentation and frame-level evaluation - improving classification reliability by 35%.</li>`,
  },
  {
    key: 'collab_realtime',
    primaryTopics: ['HCI', 'AR_VR'],
    secondaryTopics: ['DISTSYS', 'NETWORKS', 'GAMES_SIM'],
    bullet: `<li><strong>Real-time Collaborative Systems:</strong> Architected a multi-user, fault-tolerant platform using WebSockets/Socket.io and React with operational transformation - 100+ concurrent users at sub-50ms latency.</li>`,
  },
  {
    key: 'k8s_microservices',
    primaryTopics: ['DISTSYS'],
    secondaryTopics: ['NETWORKS', 'DB_DATA', 'ML_SERVING'],
    bullet: `<li><strong>Cloud-Native Microservices:</strong> Deployed enterprise apps (Digital Banking, Claims) using Angular/Java/REST/GraphQL on Dockerized microservices and Kubernetes - 99% uptime under 25K+ concurrent users.</li>`,
  },
  {
    key: 'aws_bigdata',
    primaryTopics: ['DB_DATA', 'DISTSYS'],
    secondaryTopics: ['ML_GENERAL', 'NETWORKS', 'ML_SERVING'],
    bullet: `<li><strong>Big Data on Cloud:</strong> Hands-on with AWS (EKS, S3, EC2, SQS, Lambda, DynamoDB), Apache Spark, Kafka, and MongoDB - used to support a high-throughput pipeline of 5K+ executables daily.</li>`,
  },
  {
    key: 'cicd_reliability',
    primaryTopics: ['DISTSYS'],
    secondaryTopics: ['HARDWARE'],
    bullet: `<li><strong>CI/CD &amp; Reliability Engineering:</strong> Implemented Jenkins/Docker/K8s CI/CD that cut review cycles by 30% and improved deployment reliability - earned LTIMindtree's "Star Performer" award for cross-team delivery.</li>`,
  },
  {
    key: 'networks_iot',
    primaryTopics: ['NETWORKS'],
    secondaryTopics: ['DISTSYS', 'NETSEC'],
    bullet: `<li><strong>Networked Microservice Pipelines:</strong> Operated production microservices over AWS (EKS, Lambda, SQS, S3) with Kafka/Spark for real-time threat-data ingestion - comfortable in low-latency, networked environments.</li>`,
  },
  {
    key: 'hardware_lowlevel',
    primaryTopics: ['HARDWARE'],
    secondaryTopics: ['MALWARE_RE', 'PROGLANG'],
    bullet: `<li><strong>Low-Level &amp; Binary Toolchain:</strong> Day-to-day work in disassemblers/debuggers (x64dbg, OllyDbg, DnSpy, IDA Pro) and packet-level analysis (Wireshark) - comfortable below the application layer.</li>`,
  },
  {
    key: 'ml_eval_production',
    primaryTopics: ['ML_GENERAL', 'ML_SERVING'],
    secondaryTopics: ['LLM_NLP', 'VISION'],
    bullet: `<li><strong>End-to-End ML Engineering:</strong> Production experience training, evaluating, and deploying ML - from CNN/RAG pipelines to ML-based static analysis serving 5K+ requests daily on Kubernetes/AWS.</li>`,
  },
  {
    key: 'data_pipelines',
    primaryTopics: ['DB_DATA'],
    secondaryTopics: ['DISTSYS', 'ML_GENERAL'],
    bullet: `<li><strong>Data Pipelines &amp; Querying:</strong> Built ingestion + querying pipelines using SQL, MongoDB, Spark, and Kafka - feeding both analytics and ML-based detection over 5K+ binaries/day.</li>`,
  },
  {
    key: 'leadership_education',
    primaryTopics: ['EDUCATION'],
    secondaryTopics: [],
    bullet: `<li><strong>Mentorship &amp; CS Education:</strong> President &amp; Treasurer of the ACM Student Chapter (1,000+ participants) and Technical Lead at GDSC - mentored 2,000+ students through AI and Cloud workshops.</li>`,
  },
  {
    key: 'health_trust',
    primaryTopics: ['HEALTH_BIO'],
    secondaryTopics: ['SYSSEC', 'RAG'],
    bullet: `<li><strong>Trustworthy AI for Sensitive Domains:</strong> Built explicit abstention into Pack-and-Verify so the model can refuse rather than hallucinate - directly relevant to high-stakes domains like healthcare/biomedical.</li>`,
  },

  // Fallback pool (used to fill if not enough topical matches)
  {
    key: 'fullstack_engineering',
    primaryTopics: [],
    secondaryTopics: [],
    fallback: true,
    bullet: `<li><strong>Diverse Engineering Background:</strong> 2+ years of production code at LTIMindtree across Python, Java, C++, JavaScript/TypeScript, and Go - spanning full-stack apps, ML pipelines, and security tooling.</li>`,
  },
  {
    key: 'algo_foundations',
    primaryTopics: [],
    secondaryTopics: [],
    fallback: true,
    bullet: `<li><strong>Algorithmic Foundations:</strong> Strong fundamentals in data structures, algorithms, and system design - applied through scalable production pipelines and award-winning cross-team delivery.</li>`,
  },
];

function scoreSnippet(snippet, topics) {
  if (snippet.fallback) return 0;
  let score = 0;
  for (const t of snippet.primaryTopics) if (topics.includes(t)) score += 3;
  for (const t of snippet.secondaryTopics) if (topics.includes(t)) score += 1;
  return score;
}

function selectBullets(topics) {
  const ranked = SNIPPETS
    .map(s => ({ s, score: scoreSnippet(s, topics) }))
    .filter(x => !x.s.fallback)
    .sort((a, b) => b.score - a.score);

  const chosen = [];
  for (const { s, score } of ranked) {
    if (chosen.length >= 3) break;
    if (score === 0) break;
    chosen.push(s);
  }

  // Fill from fallback pool if needed
  const fallbacks = SNIPPETS.filter(s => s.fallback);
  let fi = 0;
  while (chosen.length < 3 && fi < fallbacks.length) {
    chosen.push(fallbacks[fi++]);
  }
  // If still not 3, fill with more zero-score topical snippets to avoid <3
  if (chosen.length < 3) {
    for (const s of SNIPPETS) {
      if (chosen.length >= 3) break;
      if (!chosen.includes(s)) chosen.push(s);
    }
  }
  return chosen.map(s => s.bullet).join('\n  ');
}

// ─── Helper: tidy research phrase for splicing into prose ───────────────────
// - drops leading "<LastName> verbs" prefix when present (so e.g.
//   "Ahmad designs systems to secure sensitive computations..." becomes
//   "systems to secure sensitive computations...")
// - caps length at ~110 chars, truncating at the last comma before the cap
function tidyResearch(prof) {
  let r = prof.research.split('.')[0].trim();
  const lastName = prof.name.split(' ').pop();
  const prefix = new RegExp('^' + lastName + '\\b\\s+\\w+\\s+', 'i');
  r = r.replace(prefix, '');
  if (r.length > 110) {
    const cut = r.lastIndexOf(',', 110);
    r = (cut > 40 ? r.slice(0, cut) : r.slice(0, 110)).trim();
  }
  return r;
}

// ─── Connection sentence (links Shreya's background to the prof's research) ─
function buildConnection(prof, topics) {
  const r = tidyResearch(prof);
  const rLow = r.toLowerCase();

  if (topics.includes('MALWARE_RE')) {
    return `Your work on ${rLow} maps directly to my background as a Malware Analyst &amp; Threat Researcher at LTIMindtree, where I built ML-driven detection pipelines and reverse-engineered hundreds of binaries.`;
  }
  if (topics.includes('NETSEC') || (topics.includes('SYSSEC') && !topics.includes('LLM_NLP'))) {
    return `Your research on ${rLow} aligns with my industry work on microservice-based threat classification (integrated with Microsoft Defender) and a malware-analysis pipeline processing 5K+ binaries/day.`;
  }
  if (topics.includes('RAG') || (topics.includes('LLM_NLP') && topics.includes('AGENT'))) {
    return `Your research on ${rLow} aligns directly with my recent work on Pack-and-Verify - a multimodal RAG system with diversity-aware evidence packing and explicit verification/abstention to mitigate hallucinations.`;
  }
  if (topics.includes('LLM_NLP')) {
    return `Your focus on ${rLow} maps closely to my graduate coursework in NLP, Statistical ML, and Knowledge Representation, paired with applied LLM/RAG research (Pack-and-Verify).`;
  }
  if (topics.includes('VISION') && (topics.includes('ROBOTICS') || topics.includes('HRI'))) {
    return `Your work in ${rLow} connects directly to my real-time pose-estimation pipeline (TensorFlow/OpenCV/KeyPoint, 92% accuracy at sub-100ms latency) - relevant to skeletal tracking, motion sensing, and embodied perception.`;
  }
  if (topics.includes('DATAVIZ')) {
    return `Your research on ${rLow} resonates with my full-stack visualization engineering and real-time collaborative-systems work (WebSockets/Socket.io, 100+ concurrent users at sub-50ms latency).`;
  }
  if (topics.includes('HCI') || topics.includes('AR_VR')) {
    return `Your research on ${rLow} resonates with my real-time collaborative-systems work (WebSockets/Socket.io, 100+ concurrent users at sub-50ms latency) and full-stack interface engineering.`;
  }
  if (topics.includes('VISION')) {
    return `Your work on ${rLow} closely tracks my CNN-based vision project on real-time pose estimation - 92% accuracy at sub-100ms inference, with augmentation-driven reliability gains of 35%.`;
  }
  if (topics.includes('DB_DATA') || topics.includes('DISTSYS')) {
    return `Your work in ${rLow} aligns with my industry experience deploying full-stack microservices on Kubernetes and a high-throughput data pipeline running on AWS, Spark, Kafka, and MongoDB.`;
  }
  if (topics.includes('NETWORKS')) {
    return `Your research on ${rLow} connects with my networked-microservice background: AWS (EKS, Lambda, SQS, S3) and Kafka/Spark pipelines for real-time threat-data ingestion.`;
  }
  if (topics.includes('HARDWARE')) {
    return `Your work on ${rLow} grounds the kind of low-level analysis I do daily - disassembly, debuggers, and packet-level inspection across 300+ binaries.`;
  }
  if (topics.includes('ALGO_THEORY')) {
    return `Your work on ${rLow} is the theoretical foundation I would love to ground my applied ML and systems engineering in - combining production scale with deeper algorithmic insight.`;
  }
  if (topics.includes('EDUCATION')) {
    return `Your focus on ${rLow} resonates with my own teaching/mentorship background - ACM Chapter President &amp; GDSC Tech Lead, mentoring 2,000+ students through AI and cloud workshops.`;
  }
  if (topics.includes('HEALTH_BIO')) {
    return `Your work on ${rLow} maps directly to my interest in trustworthy AI for sensitive domains - Pack-and-Verify's abstention layer was built precisely because high-stakes outputs (e.g. medical) demand verifiable behavior.`;
  }
  if (topics.includes('ML_GENERAL')) {
    return `Your work on ${rLow} aligns with my applied ML background spanning CNNs, multimodal RAG, and ML-based static analysis at production scale.`;
  }
  return `Your focus on ${rLow} is exactly the area I am looking to immerse myself in.`;
}

// ─── "How I can contribute" paragraph ───────────────────────────────────────
function buildContribution(prof, topics) {
  const r = tidyResearch(prof);
  const rLow = r.toLowerCase();

  if (topics.includes('MALWARE_RE')) {
    return `For your group, I'd be excited to apply my malware-pipeline experience (5K+ executables/day, 60% FP reduction) and reverse-engineering toolchain (x64dbg, DnSpy, IDA Pro, Wireshark) to scaling automated triage, building ML detectors over your binary/exploit corpora, or porting Pack-and-Verify's verification mindset into adversarial settings.`;
  }
  if (topics.includes('NETSEC') || topics.includes('SYSSEC')) {
    return `For your lab, I'd love to contribute to your work on ${rLow} by combining my microservice threat-classification background with the LLM-verification techniques I built into Pack-and-Verify - particularly for trustworthy automated defense.`;
  }
  if (topics.includes('RAG') || (topics.includes('LLM_NLP') && topics.includes('AGENT'))) {
    return `For your group, I'd love to extend Pack-and-Verify's diversity-aware packing and abstention machinery to your work on ${rLow} - particularly around faithful retrieval, evaluation, and tool-using agents.`;
  }
  if (topics.includes('LLM_NLP')) {
    return `For your lab, I'd be excited to bring Pack-and-Verify and my KR/NLP coursework to your work on ${rLow} - for instance on faithful evaluation, retrieval pipelines, or instruction-tuning experiments.`;
  }
  if (topics.includes('VISION') && (topics.includes('ROBOTICS') || topics.includes('HRI'))) {
    return `For your group, I'd love to apply my real-time pose-estimation pipeline and CNN/skeletal-tracking work to your research on ${rLow} - particularly around perception, motion sensing, and on-device latency.`;
  }
  if (topics.includes('VISION')) {
    return `For your lab, I'd love to contribute by extending my real-time CNN/pose-estimation system to one of your visual-perception efforts in ${rLow}.`;
  }
  if (topics.includes('ROBOTICS') || topics.includes('HRI')) {
    return `For your group, I'd love to bring my real-time CV pipeline and collaborative-systems experience to support your robotics work on ${rLow}.`;
  }
  if (topics.includes('AR_VR')) {
    return `For your lab, I'd love to combine my real-time collaborative-systems engineering and pose-estimation/CV work to contribute to your research on ${rLow}.`;
  }
  if (topics.includes('HCI') || topics.includes('DATAVIZ')) {
    return `For your lab, I'd love to contribute to your work on ${rLow} by combining my real-time collaborative-systems experience with full-stack and visualization engineering.`;
  }
  if (topics.includes('ML_SERVING') || (topics.includes('DB_DATA') && topics.includes('ML_GENERAL'))) {
    return `For your group, I'd love to bring my AWS/Spark/Kafka/Kubernetes pipeline experience and end-to-end ML engineering to your work on ${rLow} - both on the building side and on running production-grade evaluations at scale.`;
  }
  if (topics.includes('DISTSYS') || topics.includes('DB_DATA') || topics.includes('NETWORKS')) {
    return `For your group, I'd be excited to bring my AWS/Spark/Kafka/Kubernetes pipeline experience to your work on ${rLow} - both on the building side and on running production-grade evaluations at scale.`;
  }
  if (topics.includes('HARDWARE')) {
    return `For your lab, I'd love to apply my low-level binary RE and systems-engineering background to your work on ${rLow} - bridging applied tooling and architectural fundamentals.`;
  }
  if (topics.includes('ALGO_THEORY')) {
    return `For your group, I'd love to ground my production ML/systems work in the deeper algorithmic foundations your lab develops - and to contribute implementation muscle to applied/empirical components of ${rLow}.`;
  }
  if (topics.includes('EDUCATION')) {
    return `For your group, I'd love to bring my mentorship and applied AI background to your work on ${rLow} - designing or evaluating AI-supported teaching tools and curriculum infrastructure.`;
  }
  if (topics.includes('HEALTH_BIO')) {
    return `For your group, I'd love to apply Pack-and-Verify's abstention/verification machinery to high-stakes settings related to ${rLow} - where calibrated, defensible AI behavior is essential.`;
  }
  if (topics.includes('ENV_SUSTAIN')) {
    return `For your group, I'd love to bring my data-pipeline and ML-engineering experience to your work on ${rLow} - both on building sensing/analytics infrastructure and on producing reliable applied results.`;
  }
  if (topics.includes('ML_GENERAL')) {
    return `For your group, I'd love to extend my applied ML work (CNN/RAG/static-analysis ML) to your research on ${rLow} - both on the modeling side and on production-scale evaluation.`;
  }
  return `For your group, I'd love to bring my full-stack, ML, and security-engineering experience to support your work on ${rLow}, and to learn directly from your research direction.`;
}

// ─── Build templates ────────────────────────────────────────────────────────
const TEMPLATES = {};

faculty.forEach(prof => {
  const lastName = prof.name.split(' ').pop();
  const researchShort = prof.research.split('.')[0];
  const topics = detectTopics(prof.research);

  const bullets = selectBullets(topics);
  const connection = buildConnection(prof, topics);
  const contribution = buildContribution(prof, topics);

  TEMPLATES[prof.email] = {
    subject: `Summer Research Interest - ${researchShort}`,
    body: `<p>Dear Professor ${lastName},</p>
<p>I am Shreya Sunil Kale, a CS student in my second semester of the Master's program at ASU. ${connection}</p>
<p>I bring 2+ years of professional engineering experience, and three lines of work in particular map onto your research:</p>
<ul>
  ${bullets}
</ul>
<p>${contribution}</p>
<p>I have attached my resume for your reference. I'd be very grateful for the opportunity to chat about open summer research roles or projects in your lab.</p>
<p>Thank you for your time and consideration!</p>
<p>Best regards,<br/>Shreya Sunil Kale<br/>sskale12@asu.edu | <a href="https://linkedin.com/in/kaleshreya">LinkedIn</a> | <a href="https://shreyakale.netlify.app">Portfolio</a></p>`,
  };
});

fs.writeFileSync(
  './data/email_templates.js',
  'const TEMPLATES = ' + JSON.stringify(TEMPLATES, null, 2) + ';\n\nmodule.exports = { TEMPLATES };\n'
);
console.log(`Successfully generated ${Object.keys(TEMPLATES).length} per-professor customized templates for Shreya Sunil Kale.`);

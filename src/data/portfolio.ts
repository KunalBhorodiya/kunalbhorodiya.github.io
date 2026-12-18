export const profile = {
  // Edit this block to update the Home, About, and Contact sections.
  name: 'Kunal Bhorodiya',
  title: 'Unreal Engine Gameplay & Simulation Developer',
  heroLabel: 'Unreal Engine Developer',
  specialties: 'C++ / Gameplay / Simulation',
  location: 'Jaipur, Rajasthan, India',
  headline: 'I build interactive worlds and immersive experiences.',
  introduction: 'I am an Unreal Engine developer with over four years of experience building multiplayer gameplay, VR applications, and real-time simulations for PC and XR. I work with C++ and Blueprints on networked gameplay, dedicated servers, AI behaviors, and runtime tools.',
  philosophy: 'I build reusable gameplay and simulation systems with clear component boundaries, so teams can extend them as requirements change.',
  careerSummary: 'At KravisTech, I developed VR and gameplay systems. At Lepasa, I worked on multiplayer gameplay and digital twin experiences. My portfolio also includes VR training work at Rams Creative.',
  interests: 'Modular gameplay architecture, multiplayer interaction, runtime tools, and real-time training simulations.',
  availability: 'Open to remote employment, job opportunities, freelance projects, and simulation development opportunities.',
  resume: '/resume/Kunal_Bhorodiya_Resume.pdf',
  // Save your photo in public/images/profile/ and enter its URL path here, e.g. '/images/profile/portrait.webp'.
  photo: '/images/profile/portrait.png',
  learning: '',
  contacts: [
    { label: 'Email', href: 'mailto:bhorodiya.kunal@gmail.com' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/kunal-bhorodiya-292056136' },
    { label: 'GitHub', href: 'https://github.com/KunalBhorodiya' },
  ],
};

export const categories = ['Gameplay', 'VR & Simulation', 'Multiplayer', 'AI', 'Tools & Plugins', 'Algorithms'] as const;

interface Experience {
  company: string;
  title?: string;
  period?: string;
  responsibilities?: string[];
  projects?: string[];
  technologies?: string[];
}

export const experience: Experience[] = [
  {
    company: 'KravisTech',
    title: 'Unreal Engine Developer',
    period: 'Sep 2025 – Aug 2026',
    responsibilities: [
      'Developed enemy AI and VR interaction systems',
      'Implemented gameplay mechanics in C++ and Blueprints',
      'Built reusable gameplay systems and interaction logic',
    ],
    projects: ['Defence VR Simulation'],
    technologies: ['Unreal Engine', 'C++', 'Blueprints', 'Virtual Reality'],
  },
  {
    company: 'Lepasa',
    title: 'Unreal Engine Developer',
    period: 'Jan 2022 – Dec 2024',
    responsibilities: [
      'Developed multiplayer gameplay, replication, and player communication systems',
      'Built digital twins and interactive metaverse environments',
      'Implemented runtime asset import pipelines and managed dedicated servers',
      'Integrated backend APIs and Pixel Streaming',
      'Developed VR support and AI-driven NPCs, and worked on animation and character interactions',
    ],
    projects: ['Lepasa Metaverse Digital Twin'],
    technologies: ['Unreal Engine', 'Dedicated Servers', 'Pixel Streaming', 'REST APIs'],
  },
  {
    company: 'Rams Creative',
    title: 'Unity Developer – VR & Interactive Simulations',
    period: '2021 – Jan 2022',
    responsibilities: [
      'Developed interactive VR training simulations using Unity and C#',
      'Implemented VR object interactions, grabbing, and manipulation mechanics',
      'Created scenario-based training workflows and interactive environments',
      'Developed reusable components for simulation systems',
      'Debugged gameplay mechanics and optimized VR performance',
    ],
    projects: ['VR Training Simulations', 'Interactive Learning Experiences', 'Virtual Equipment Interaction Systems'],
    technologies: ['Unity 3D', 'C#', 'Virtual Reality', 'XR Interaction Toolkit', 'Physics', 'Animation', 'Git', 'Visual Studio'],
  },
];

export const education = [
  { degree: 'Master of Computer Applications (MCA)', institution: 'Jaipur National University', location: 'Jaipur', period: '2020–2022' },
  { degree: 'Bachelor of Computer Applications (BCA)', institution: 'Parishkar College of Global Excellence', location: 'Jaipur', period: '2015–2017' },
];

export const skills = {
  Programming: ['C++', 'Object-oriented programming', 'Data structures', 'Algorithms', 'Blueprints'],
  'Unreal Engine': ['Unreal Engine 4 and 5', 'Gameplay Framework', 'Actor and Component architecture', 'Enhanced Input', 'UMG', 'Animation systems', 'Materials', 'Render Targets', 'Pixel Streaming', 'Runtime asset importing'],
  Multiplayer: ['Replication', 'Remote Procedure Calls', 'Client-server architecture', 'Network authority', 'Dedicated servers', 'Multiplayer gameplay systems'],
  'Gameplay AI': ['Behavior Trees', 'Blackboards', 'StateTree', 'AI Perception', 'Navigation systems', 'Pathfinding'],
  'VR and Simulation': ['OpenXR', 'Meta Quest', 'PCVR', 'VR interaction', 'Training simulations', 'Real-time visualization'],
  'Development Tools': ['Git', 'Visual Studio', 'Rider', 'Visual Studio Code', 'Unity'],
  'Backend Integration': ['REST APIs'],
};

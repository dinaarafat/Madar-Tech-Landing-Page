const http = require('http');

const sessionCookie = 'madar_session=0DHtZrorIpRMqc80rpcWdliYqOt3dyzVk_Xh1VYApI0';
const content = {
  siteTitle: "Madar Tech",
  brandLogo: "assets/images/Artboard 1.png",
  navigation: ["الرئسية", "من نحن", "خدمتنا", "البرامج التدريبية", "تواصل معنا"],
  heroSlides: [
    {
      title: "مساحتك للتعلّم\ntالتطور، وصناعة الفرص",
      description: "مدار تك مؤسسة تعليمية وتدريبية في خانيونس، نعمل على توفير بيئة تساعد الطالب والخريجين والشباب على تطوير مهاراتهم، واكتساب الخبرات العملية، والانطلاق نحو فرص جديدة.",
      image: "assets/images/bg1.jpg",
      primaryLabel: "تواصل معنا",
      primaryHref: "#contact",
      secondaryLabel: "اكتشف خدمتنا",
      secondaryHref: "#Services",
      displayOrder: 0
    }
  ],
  sections: [
    {
      id: "about",
      type: "about",
      title: "نتعلم اليوم لنصنع فرص الغد",
      items: [],
      description: "مدار تك مؤسسة تعليمية وتدريبية تسعى إلى ربط المعرفة الأكاديمية بالتطبيق العملي، من خلال تقديم برامج تدريبية وأنشطة تعليمية تساعد الشباب على تطوير قدراتهم ومواكبة متطلبات سوق العمل.",
      visionTitle: "الرؤية",
      vision: "أن نكون بيئة تعليمية وتدريبية تساهم في بناء جيل يمتلك المعرفة والمهارة والقدرة على صناعة الفرص.",
      missionTitle: "الرسالة",
      mission: "توفير فرص تعليم وتدريب نوعية تساعد الأفراد على اكتشاف إمكاناتهم وتطوير مهاراتهم وتحويل المعرفة إلى تطبيق عملي"
    }
  ],
  footer: {
    tagline: "نتعلم اليوم لنصنع فرص الغد.",
    links: [],
    socialLinks: [],
    copyright: "جميع الحقوق محفوظة © 2026",
    brand: "مدار تك"
  },
  appearance: { primaryColor: "#06243d", accentColor: "#d5e159", backgroundColor: "#f4f7fa" },
  translations: { 
    en: { 
      siteTitle: "Madar Tech",
      brandLogo: "assets/images/Artboard 1.png",
      navigation: ["Home", "About us", "Services", "Training programs", "Contact us"],
      heroSlides: [
        {
          title: "Your space to learn,\ngrow, and create opportunities",
          description: "Madar Tech is an educational and training institution in Khan Younis. We help students, graduates, and young people develop their skills, gain practical experience, and discover new opportunities.",
          image: "assets/images/bg1.jpg",
          primaryLabel: "Contact us",
          primaryHref: "#contact",
          secondaryLabel: "Explore our services",
          secondaryHref: "#Services",
          displayOrder: 0
        }
      ],
      sections: [
        {
          id: "about",
          type: "about",
          title: "Learn today to create tomorrow's opportunities",
          items: [],
          description: "Madar Tech connects academic knowledge with practical experience through training programs and educational activities that help young people develop their abilities and meet the needs of the job market.",
          visionTitle: "Our vision",
          vision: "To be an educational and training environment that helps build a generation with the knowledge, skills, and confidence to create opportunities.",
          missionTitle: "Our mission",
          mission: "To provide quality learning and training opportunities that help people discover their potential, develop their skills, and put knowledge into practice."
        }
      ],
      footer: {
        tagline: "Learn today to create tomorrow's opportunities.",
        links: [],
        socialLinks: [],
        copyright: "All rights reserved © 2026",
        brand: "Madar Tech"
      }
    }
  }
};

const postData = JSON.stringify(content);

const options = {
  hostname: '127.0.0.1',
  port: 4173,
  path: '/api/content',
  method: 'PUT',
  headers: {
    'Content-Type': 'application/json',
    'Cookie': sessionCookie,
    'Content-Length': Buffer.byteLength(postData)
  }
};

const req = http.request(options, (res) => {
  console.log('STATUS:', res.statusCode);
  console.log('HEADERS:', JSON.stringify(res.headers, null, 2));
  let data = '';
  res.on('data', chunk => data += chunk);
  res.on('end', () => {
    console.log('BODY:', data);
  });
});

req.on('error', (e) => {
  console.error('ERROR:', e.message);
});

req.write(postData);
req.end();
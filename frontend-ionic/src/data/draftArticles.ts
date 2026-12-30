import type { WellnessArticle } from './articles';

// Candidates for editorial review. No publication or Well Live review dates have been assigned.
export const draftArticles: WellnessArticle[] = [
  {
    id: 'fiber-and-digestion', title: 'Food, fiber, and constipation', topic: 'Digestive nutrition',
    concernIds: ['constipation'],
    summary: 'Explore common sources of fiber and why fluids appear alongside food in discussions of constipation.',
    sourceName: 'National Institute of Diabetes and Digestive and Kidney Diseases',
    sourceUrl: 'https://www.niddk.nih.gov/health-information/digestive-diseases/constipation/eating-diet-nutrition',
    sections: [
      { heading: 'Where fiber turns up', text: 'Beans, whole grains, fruit, and vegetables are examples of foods that contain fiber. The NIDDK guide groups examples by food type, so a reader can start with foods they already know.' },
      { heading: 'Why the guide discusses drinks', text: 'The guide explains the part liquids play as fiber moves through the digestive system. It also describes why a conversation about individual food or fluid needs may be useful.' },
    ],
  },
  {
    id: 'everyday-hydration', title: 'Water and everyday drinks', topic: 'Hydration',
    concernIds: ['hydration'],
    summary: 'Explore where the water in a typical day comes from, including drinks and foods.',
    sourceName: 'Centers for Disease Control and Prevention',
    sourceUrl: 'https://www.cdc.gov/healthy-weight-growth/water-healthy-drinks/index.html',
    sections: [
      { heading: 'Water beyond the glass', text: 'Drinking water is one source of fluid. The CDC also describes water in other drinks and in foods such as fruits and vegetables. Activity and weather are among the reasons daily needs can vary.' },
      { heading: 'Everyday examples', text: 'The source gives examples such as keeping a refillable bottle nearby or adding fruit for flavor. Its drink guide compares several familiar options.' },
    ],
  },
  {
    id: 'meal-preparation', title: 'Ideas for preparing meals', topic: 'Practical nutrition',
    concernIds: ['preparing_meals', 'diet_and_nutrition'],
    summary: 'Find a starting point for cooking by choosing a meal, a type of dish, or an ingredient you enjoy.',
    sourceName: 'MedlinePlus · National Library of Medicine',
    sourceUrl: 'https://medlineplus.gov/recipes/',
    sections: [
      { heading: 'Start with the meal', text: 'The collection has separate sections for breakfast, lunch, and dinner. Someone looking for just one part of a meal can go straight to soups, salads, or side dishes.' },
      { heading: 'Explore a different route', text: 'MedlinePlus also groups recipes into categories such as vegetarian and dairy free. Open a recipe there to see its ingredients and preparation steps.' },
    ],
  },
  {
    id: 'healthy-relationships', title: 'Listening and trust in relationships', topic: 'Relationships',
    concernIds: ['partner', 'friends'],
    summary: 'Explore what feeling heard, respected, and safe can look like in a close relationship.',
    sourceName: 'NIH News in Health',
    sourceUrl: 'https://newsinhealth.nih.gov/2018/04/building-social-bonds',
    sections: [
      { heading: 'Room for two perspectives', text: 'People can care about one another and still disagree. NIH describes listening, speaking about feelings, and making decisions together as examples of how respect can show up in conversation.' },
      { heading: 'Connections across daily life', text: 'The article looks at partnerships, family ties, and friendships. It also discusses boundaries, hurtful behavior, and sources of support.' },
    ],
  },
  {
    id: 'social-connection', title: 'Finding everyday connection', topic: 'Social connection',
    concernIds: ['loneliness_or_isolation'],
    summary: 'Read about small opportunities to connect, from checking in with a friend to joining a shared activity.',
    sourceName: 'Centers for Disease Control and Prevention',
    sourceUrl: 'https://www.cdc.gov/social-connectedness/improving/index.html',
    sections: [
      { heading: 'A place to begin', text: 'Connection can start with people and places already in daily life. The CDC offers examples such as getting to know a neighbor, making time for a call, or meeting people through a shared interest.' },
      { heading: 'Giving and receiving support', text: 'The source also considers the quality of a connection: having someone to ask for help, offering help in return, and finding ways to stay in touch when circumstances change.' },
    ],
  },
  {
    id: 'caregiver-support', title: 'Support for people who give care', topic: 'Caregiving',
    concernIds: ['caregiver_responsibilities'],
    summary: 'Learn about the work of caregiving and find resources that focus on the person giving care.',
    sourceName: 'MedlinePlus · National Library of Medicine',
    sourceUrl: 'https://medlineplus.gov/caregivers.html',
    sections: [
      { heading: 'What giving care can involve', text: 'Care may include arranging a ride, preparing food, helping with daily tasks, or keeping someone company. Some of this work happens from a distance. The overview describes several ways people take part.' },
      { heading: 'The caregiver’s own needs', text: 'MedlinePlus discusses how care responsibilities can fit alongside work and family commitments. Its resources include information about caregiver stress and finding support.' },
    ],
  },
  {
    id: 'healthcare-cost-support', title: 'Finding help with U.S. health care costs', topic: 'Financial health',
    concernIds: ['money', 'insurance'],
    summary: 'Explore U.S. resources for questions about medical bills and costs left outside insurance coverage.',
    sourceName: 'MedlinePlus · National Library of Medicine',
    sourceUrl: 'https://medlineplus.gov/financialassistance.html',
    sections: [
      { heading: 'When a bill raises questions', text: 'Even with insurance, a person may have expenses to pay. MedlinePlus identifies people who can discuss a particular bill, including a clinic or hospital billing office and a social worker.' },
      { heading: 'Finding assistance information', text: 'The page points to government and nonprofit resources, including guides to medical bills. Each program explains its own eligibility criteria.' },
    ],
  },
  {
    id: 'meaning-and-purpose', title: 'Exploring meaning and purpose', topic: 'Spiritual wellbeing',
    concernIds: ['loss_of_meaning_or_purpose'],
    summary: 'Consider what gives everyday life meaning through the VA’s Whole Health reflections on values and purpose.',
    sourceName: 'U.S. Department of Veterans Affairs · Whole Health',
    sourceUrl: 'https://www.va.gov/WHOLEHEALTH/circle-of-health/spirit-soul.asp',
    sections: [
      { heading: 'What matters to you', text: 'The VA resource invites readers to consider the people, activities, and values that give their lives meaning. It describes service and personal growth alongside religious practices.' },
      { heading: 'Ways to reflect', text: 'The page includes prompts about values and links to reflection exercises. Readers can explore the examples that fit their own beliefs and experience.' },
    ],
  },
];

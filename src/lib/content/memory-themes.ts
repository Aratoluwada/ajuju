export type MatchItem = { id: string; name: string; mark: string; tone: string; iconSlug?: string };
export type Theme = { id: string; name: string; description: string; icon: string; cards: MatchItem[] };

const DEVELOPER_ICON_SLUGS: Record<string, string> = {
  html: "html5", css: "css", javascript: "javascript", typescript: "typescript",
  react: "react", nextjs: "nextdotjs", vite: "vite", node: "nodedotjs",
  python: "python", cpp: "cplusplus", git: "git", github: "github",
  firebase: "firebase", figma: "figma", arduino: "arduino", esp32: "espressif",
  autocad: "autodesk", docker: "docker", mongodb: "mongodb", tailwind: "tailwindcss",
};

/**
 * Online matches refer to cards by position, so keep the first 16 cards of each
 * theme in order. Theme ids must match private.game_options in the database.
 */
export const MEMORY_THEMES: Theme[] = [
  {
    id: "developers", name: "Developer World", description: "Languages, frameworks and tools.", icon: "⌘",
    cards: [
      ["html","HTML","5"],["css","CSS","#"],["javascript","JavaScript","JS"],["typescript","TypeScript","TS"],
      ["react","React","⚛"],["nextjs","Next.js","N"],["vite","Vite","ϟ"],["node","Node.js","⬡"],
      ["python","Python","Py"],["cpp","C++","C++"],["git","Git","◆"],["github","GitHub","◉"],
      ["firebase","Firebase","ϟ"],["figma","Figma","F"],["arduino","Arduino","⌁"],["esp32","ESP32","32"],
      ["autocad","AutoCAD","A"],["docker","Docker","▣"],["mongodb","MongoDB","M"],["tailwind","Tailwind","≈"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"developer",iconSlug:DEVELOPER_ICON_SLUGS[id]})),
  },
  {
    id: "food", name: "Food & Snacks", description: "A little bit of everything delicious.", icon: "🍉",
    cards: [
      ["jollof","Jollof rice","🍚"],["pizza","Pizza","🍕"],["burger","Burger","🍔"],["suya","Suya","🍢"],
      ["icecream","Ice cream","🍦"],["doughnut","Doughnut","🍩"],["watermelon","Watermelon","🍉"],["banana","Banana","🍌"],
      ["taco","Taco","🌮"],["sushi","Sushi","🍣"],["popcorn","Popcorn","🍿"],["pineapple","Pineapple","🍍"],
      ["coconut","Coconut","🥥"],["cake","Cake","🎂"],["fries","Fries","🍟"],["pepper","Pepper","🌶️"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"food"})),
  },
  {
    id: "animals", name: "Animal Kingdom", description: "Wild, cute and wonderfully weird.", icon: "🦁",
    cards: [
      ["lion","Lion","🦁"],["elephant","Elephant","🐘"],["giraffe","Giraffe","🦒"],["monkey","Monkey","🐒"],
      ["panda","Panda","🐼"],["fox","Fox","🦊"],["turtle","Turtle","🐢"],["dolphin","Dolphin","🐬"],
      ["eagle","Eagle","🦅"],["penguin","Penguin","🐧"],["frog","Frog","🐸"],["butterfly","Butterfly","🦋"],
      ["shark","Shark","🦈"],["rabbit","Rabbit","🐰"],["zebra","Zebra","🦓"],["owl","Owl","🦉"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"animals"})),
  },
  {
    id: "sports", name: "Sports & Games", description: "For the competitive ones.", icon: "🏆",
    cards: [
      ["football","Football","⚽"],["basketball","Basketball","🏀"],["tennis","Tennis","🎾"],["volleyball","Volleyball","🏐"],
      ["cricket","Cricket","🏏"],["baseball","Baseball","⚾"],["rugby","Rugby","🏉"],["badminton","Badminton","🏸"],
      ["boxing","Boxing","🥊"],["cycling","Cycling","🚴"],["swimming","Swimming","🏊"],["golf","Golf","⛳"],
      ["chess","Chess","♟️"],["bowling","Bowling","🎳"],["skateboard","Skateboarding","🛹"],["racing","Racing","🏎️"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"sports"})),
  },
  {
    id: "music", name: "Music & Vibes", description: "Instruments, sounds and good energy.", icon: "🎧",
    cards: [
      ["headphones","Headphones","🎧"],["guitar","Guitar","🎸"],["piano","Piano","🎹"],["drums","Drums","🥁"],
      ["microphone","Microphone","🎤"],["trumpet","Trumpet","🎺"],["saxophone","Saxophone","🎷"],["violin","Violin","🎻"],
      ["speaker","Speaker","🔊"],["notes","Music notes","🎶"],["dj","DJ","🎛️"],["radio","Radio","📻"],
      ["cassette","Cassette","📼"],["vinyl","Vinyl","💿"],["concert","Concert","🎫"],["dance","Dance","💃"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"music"})),
  },
  {
    id: "space", name: "Space & Science", description: "Big ideas from a bigger universe.", icon: "🚀",
    cards: [
      ["rocket","Rocket","🚀"],["planet","Planet","🪐"],["moon","Moon","🌙"],["sun","Sun","☀️"],
      ["star","Star","⭐"],["astronaut","Astronaut","🧑‍🚀"],["telescope","Telescope","🔭"],["alien","Alien","👽"],
      ["satellite","Satellite","🛰️"],["comet","Comet","☄️"],["atom","Atom","⚛️"],["microscope","Microscope","🔬"],
      ["magnet","Magnet","🧲"],["dna","DNA","🧬"],["testtube","Test tube","🧪"],["earth","Earth","🌍"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"space"})),
  },
  {
    id: "travel", name: "Around the World", description: "Landmarks, transport and adventures.", icon: "🌍",
    cards: [
      ["airplane","Airplane","✈️"],["train","Train","🚆"],["ship","Ship","🚢"],["bus","Bus","🚌"],
      ["car","Car","🚗"],["bicycle","Bicycle","🚲"],["compass","Compass","🧭"],["suitcase","Suitcase","🧳"],
      ["beach","Beach","🏖️"],["mountain","Mountain","⛰️"],["tent","Tent","⛺"],["camera","Camera","📷"],
      ["paris","Paris","🗼"],["london","London","🎡"],["pyramid","Pyramids","🔺"],["map","Map","🗺️"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"travel"})),
  },
  {
    id: "everyday", name: "Everyday Things", description: "The familiar stuff all around us.", icon: "🎒",
    cards: [
      ["phone","Phone","📱"],["laptop","Laptop","💻"],["watch","Watch","⌚"],["key","Key","🔑"],
      ["book","Book","📚"],["umbrella","Umbrella","☂️"],["glasses","Glasses","👓"],["backpack","Backpack","🎒"],
      ["lamp","Lamp","💡"],["chair","Chair","🪑"],["clock","Clock","🕒"],["toothbrush","Toothbrush","🪥"],
      ["football","Football","⚽"],["gift","Gift","🎁"],["envelope","Envelope","✉️"],["scissors","Scissors","✂️"],
    ].map(([id,name,mark]) => ({id,name,mark,tone:"everyday"})),
  },
];

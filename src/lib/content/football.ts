import type { Question } from "@/lib/games/quiz";

export const FOOTBALL_CATEGORIES = ["Clubs", "Players", "International", "Rules & History"] as const;
type Category = (typeof FOOTBALL_CATEGORIES)[number];
type Row = [string, string, [string, string, string], string];

// Keep to facts that don't change from season to season.
const BANK: Record<Category, Row[]> = {
  Clubs: [
    ["Which club plays its home matches at Anfield?", "Liverpool", ["Chelsea", "Arsenal", "Everton"], "Anfield has been Liverpool's home since 1892."],
    ["Which club is nicknamed Los Blancos?", "Real Madrid", ["Barcelona", "Atlético Madrid", "Sevilla"], "Los Blancos means 'the whites', after the club's kit."],
    ["What is the name of Manchester City's home stadium?", "Etihad Stadium", ["Old Trafford", "Emirates Stadium", "Stamford Bridge"], "Manchester City moved there in 2003."],
    ["Which Italian club is known as the Old Lady?", "Juventus", ["AC Milan", "Inter Milan", "Roma"], "In Italian the nickname is La Vecchia Signora."],
    ["Which club is nicknamed the Gunners?", "Arsenal", ["Tottenham Hotspur", "Chelsea", "West Ham United"], "Workers at a weapons factory in Woolwich started the club."],
    ["Which club plays at Old Trafford?", "Manchester United", ["Manchester City", "Leeds United", "Liverpool"], "Old Trafford is known as the Theatre of Dreams."],
    ["Camp Nou is the famous home of which club?", "Barcelona", ["Real Madrid", "Valencia", "Bayern Munich"], "Camp Nou opened in 1957."],
    ["Which two Milan clubs share the San Siro?", "AC Milan and Inter Milan", ["Roma and Lazio", "Juventus and Torino", "Napoli and Genoa"], "Their matches against each other are called the Milan derby."],
    ["Enyimba, twice champions of Africa, are from which country?", "Nigeria", ["Ghana", "Egypt", "South Africa"], "Enyimba won the CAF Champions League in 2003 and 2004."],
    ["Al Ahly and Zamalek are rival clubs in which country?", "Egypt", ["Morocco", "Tunisia", "Algeria"], "Both clubs are based in Greater Cairo."],
  ],
  Players: [
    ["Who is known as CR7?", "Cristiano Ronaldo", ["Lionel Messi", "Kylian Mbappé", "Neymar"], "CR7 joins his initials with his shirt number."],
    ["Which position did Gianluigi Buffon play?", "Goalkeeper", ["Defender", "Midfielder", "Forward"], "Buffon won the World Cup with Italy in 2006."],
    ["Which country does Mohamed Salah come from?", "Egypt", ["Morocco", "Senegal", "Algeria"], "Fans call him the Egyptian King."],
    ["Which country did Pelé play for?", "Brazil", ["Argentina", "Portugal", "Uruguay"], "Pelé won three World Cups: 1958, 1962 and 1970."],
    ["Jay-Jay Okocha played for which country?", "Nigeria", ["Ghana", "Cameroon", "Senegal"], "Fans joked he was so good they named him twice."],
    ["Which country did Diego Maradona play for?", "Argentina", ["Brazil", "Spain", "Italy"], "He captained Argentina to win the 1986 World Cup."],
    ["Didier Drogba played for which country?", "Côte d’Ivoire", ["Ghana", "Mali", "Senegal"], "Drogba is his country's record goalscorer."],
    ["Samuel Eto’o played for which country?", "Cameroon", ["Nigeria", "Gabon", "Togo"], "Eto’o won the Africa Cup of Nations in 2000 and 2002."],
    ["Which African player won the Ballon d'Or in 1995?", "George Weah", ["Nwankwo Kanu", "Roger Milla", "Abedi Pele"], "George Weah later became president of Liberia."],
    ["Asisat Oshoala is a star of which national team?", "Nigeria", ["South Africa", "Zambia", "Ghana"], "She has won African Women's Footballer of the Year many times."],
  ],
  International: [
    ["What is the nickname of Nigeria's men's team?", "Super Eagles", ["Black Stars", "Indomitable Lions", "Atlas Lions"], "Nigeria's women's team is called the Super Falcons."],
    ["Which country won the 2022 men's World Cup?", "Argentina", ["France", "Brazil", "Croatia"], "Argentina beat France on penalties in the final."],
    ["Which country hosted the 2010 men's World Cup?", "South Africa", ["Germany", "Brazil", "Japan"], "It was the first men's World Cup held in Africa."],
    ["The Black Stars represent which country?", "Ghana", ["Nigeria", "Cameroon", "Togo"], "The name comes from the black star on Ghana's flag."],
    ["Which country's team is called the Indomitable Lions?", "Cameroon", ["Morocco", "Senegal", "Kenya"], "Cameroon reached the World Cup quarter-finals in 1990."],
    ["Which African team reached the 2022 World Cup semi-finals?", "Morocco", ["Senegal", "Ghana", "Tunisia"], "Morocco were the first African team to go that far."],
    ["How often is the men's World Cup usually held?", "Every 4 years", ["Every year", "Every 2 years", "Every 5 years"], "The women's World Cup is also held every four years."],
    ["Which country won the 2023 Women's World Cup?", "Spain", ["England", "Sweden", "Australia"], "Spain beat England 1–0 in the final."],
    ["Which country won Olympic men's football gold in 1996?", "Nigeria", ["Argentina", "Brazil", "Italy"], "Nigeria beat Argentina 3–2 in the final."],
    ["What colour shirts does Brazil usually wear?", "Yellow", ["Red", "Purple", "Black"], "Brazil's team is often called the Canarinho, or little canary."],
  ],
  "Rules & History": [
    ["How many players does one team start a match with?", "11", ["9", "10", "12"], "That includes the goalkeeper."],
    ["How long is a normal match, without added time?", "90 minutes", ["80 minutes", "100 minutes", "120 minutes"], "A match has two halves of 45 minutes."],
    ["Which country won the first men's World Cup in 1930?", "Uruguay", ["Brazil", "Italy", "Argentina"], "Uruguay also hosted that first tournament."],
    ["Which card means a player is sent off?", "Red", ["Yellow", "Blue", "Green"], "Two yellow cards in one match also mean a red card."],
    ["Who can handle the ball inside their own penalty area?", "The goalkeeper", ["The captain", "Any defender", "The striker"], "Outside the area, goalkeepers follow the same rule as everyone else."],
    ["What is it called when one player scores three goals in a match?", "A hat-trick", ["A clean sheet", "An own goal", "A free kick"], "Players who score one often keep the match ball."],
    ["What does a clean sheet mean?", "The team let in no goals", ["The team had no fouls", "The kit was washed", "Nobody was substituted"], "Goalkeepers and defenders are proud of clean sheets."],
    ["How far is the penalty spot from the goal line?", "11 metres", ["5 metres", "16 metres", "20 metres"], "That is the same as 12 yards."],
    ["What does VAR stand for?", "Video assistant referee", ["Very accurate result", "Video action replay", "Visual area review"], "VAR officials help the referee check big decisions."],
    ["What restarts play after the ball crosses the side line?", "Throw-in", ["Corner kick", "Goal kick", "Penalty"], "Both feet must be on the ground when the ball is thrown."],
  ],
};

export const FOOTBALL_QUESTIONS: Question[] = FOOTBALL_CATEGORIES.flatMap((category) =>
  BANK[category].map(([prompt, correct, wrong, fact]) => ({ id: prompt, category, prompt, correct, wrong, fact })),
);

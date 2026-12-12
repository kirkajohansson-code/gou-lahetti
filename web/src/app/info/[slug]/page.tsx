import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";

interface InfoPageContent {
  title: string;
  subtitle: string;
  sections: { heading: string; body: string }[];
}

const INFO_PAGES: Record<string, InfoPageContent> = {
  "kumppaneille": {
    title: "Ovikko yrityskumppaneille",
    subtitle: "Liitä ravintolasi, kahvilasi, apteekkisi tai kivijalkaliikkeesi mukaan ilman raskaita 30 % komissioita.",
    sections: [
      {
        heading: "Läpinäkyvä hinnoittelu",
        body: "Ovikko perii vain 5 % komission tilauksen arvosta. Haluamme, että kate jää sinne minne se kuuluu — paikalliselle yrittäjälle.",
      },
      {
        heading: "Helppo käyttöönotto",
        body: "Kauppiasportaali toimii suoraan selaimessa tai keittiön tabletilla ilman kalliita laitevuokria. Voit päivittää hinnat ja lounaslistat vaikka ottamalla kuvan paperilistasta.",
      },
    ],
  },
  "tietoa-meista": {
    title: "Tietoa Gousta",
    subtitle: "Suomalainen teknologiayritys, joka rakentaa reilumpaa paikalliskauppaa ja kotiinkuljetusta.",
    sections: [
      {
        heading: "Miksi Ovikko perustettiin?",
        body: "Huomasimme, että perinteisten kuljetusalustojen korkeat komissiot syövät pienten ravintoloiden ja kivijalkaliikkeiden kannattavuuden. Ovikko syntyi tarjoamaan modernin, kevyen ja reilun vaihtoehdon Helsingissä, Espoossa, Vantaalla, Turussa ja Tampereella.",
      },
      {
        heading: "Paikallinen ekosysteemi",
        body: "Yhdistämme asiakkaat, paikalliset kauppiaat ja itsenäiset Y-tunnuslähetit avoimella ja läpinäkyvällä alustalla.",
      },
    ],
  },
  "reilu-malli": {
    title: "Reilu 5 % malli",
    subtitle: "Mitä me edustamme: läpinäkyvyyttä kauppiaille, vapautta läheteille ja järkeviä hintoja asiakkaille.",
    sections: [
      {
        heading: "Kauppiaille 5 % komissio",
        body: "Kun komissio on kohtuullinen, ravintolan ei tarvitse nostaa annoshintoja alustalla. Asiakas saa ruoan samaan hintaan kuin paikan päältä.",
      },
      {
        heading: "Läheteille aito yrittäjän vapaus",
        body: "Lähetit näkevät tarkan palkkion, noutoajan ja osoitteen ennen keikan hyväksymistä, ja keikan hylkäämisestä ei koskaan rangaista.",
      },
    ],
  },
  "tyopaikat": {
    title: "Työpaikat Ovikossa",
    subtitle: "Tule rakentamaan Suomen raikkainta paikalliskaupan alustaa.",
    sections: [
      {
        heading: "Avoimet roolit",
        body: "Etsimme jatkuvasti osaajia ohjelmistokehitykseen (Python, Next.js, AI-automaatio), kauppiasmyyntiin ja asiakaskokemukseen.",
      },
      {
        heading: "Lähetä avoin hakemus",
        body: "Kerro itsestäsi osoitteeseen rekry@ovikko.fi — vastaamme jokaiselle hakijalle henkilökohtaisesti.",
      },
    ],
  },
  "vastuullisuus": {
    title: "Vastuullisuus",
    subtitle: "Kestävä kaupunkilogistiikka ja paikallisten yrittäjien elinvoima.",
    sections: [
      {
        heading: "Vähäpäästöiset kuljetukset",
        body: "Suosimme keskusta-alueilla polkupyörä-, sähköpyörä- ja sähköskootterikuljetuksia sekä älykästä noutoaikojen synkronointia turhan tyhjäkäynnin välttämiseksi.",
      },
      {
        heading: "Reilu veronmaksu Suomeen",
        body: "Kaikki alustan kuitit noudattavat Suomen ALV-kantoja (13,5 % ja 25,5 %) ja Y-tunnuslähettien alv-statusta läpinäkyvästi.",
      },
    ],
  },
  "turvallisuus": {
    title: "Turvallisuus",
    subtitle: "Asiakkaiden, kauppiaiden ja lähettien turvallisuus on kaiken toimintamme perusta.",
    sections: [
      {
        heading: "Suojattu yhteydenpito",
        body: "Lähettien ja asiakkaiden välinen viestintä tapahtuu suojatusti paljastamatta pysyviä puhelinnumeroita.",
      },
      {
        heading: "Elintarviketurvallisuus",
        body: "Toimituksissa käytetään lämpöeristettyjä kuljetuslaukkuja ja noudatetaan Ruokaviraston hygieniaohjeita.",
      },
    ],
  },
  "sijoittajat": {
    title: "Sijoittajat",
    subtitle: "Kevyt teknologiarakenne, matalat kiinteät kulut ja skaalautuva paikallinen markkinapaikka.",
    sections: [
      {
        heading: "Liiketoimintamalli",
        body: "Ovikko hyödyntää tekoälyavusteista kauppiasonboardingia ja kevyttä pilviarkkitehtuuria, mikä mahdollistaa kannattavan kasvun huomattavasti pienemmällä pääomalla kuin perinteiset alustat.",
      },
      {
        heading: "Yhteydenotot",
        body: "Sijoittajakyselyt: investors@ovikko.fi.",
      },
    ],
  },
  "yhteisosaannot": {
    title: "Yhteisösäännöt",
    subtitle: "Kunnioittava ja reilu käyttäytyminen kuuluu kaikille Goun käyttäjille.",
    sections: [
      {
        heading: "Kohtele muita kunnioittavasti",
        body: "Odotamme asiakkailta, ravintolahenkilökunnalta ja läheteiltä asiallista ja syrjimätöntä käytöstä kaikissa kohtaamisissa.",
      },
      {
        heading: "Rikkomuksista ilmoittaminen",
        body: "Mahdollisista häiriötilanteista voi ilmoittaa luottamuksellisesti Ilmianna ongelma -sivun kautta.",
      },
    ],
  },
  "gou-express": {
    title: "Ovikko Express -kuljetuspalvelu",
    subtitle: "Nopea saman tunnin kuriirikuljetus verkkokaupoille ja ravintoloiden omille tilauskanaville.",
    sections: [
      {
        heading: "Oma verkkokauppa, Goun kuljetus",
        body: "Yritykset voivat tilata Ovikko-lähetin suoraan API-rajapinnan kautta toimittamaan oman verkkokauppansa tilaukset asiakkaalle 30–60 minuutissa.",
      },
    ],
  },
  "gou-market": {
    title: "Ovikko Market",
    subtitle: "Päivittäistavarat, lähikaupat ja arjen tarvikkeet kotiovellesi nopeasti.",
    sections: [
      {
        heading: "Lähikaupat samassa sovelluksessa",
        body: "Tilaa ruokaostokset, välipalat, apteekkituotteet ja arjen käyttötavarat suoraan lähimmästä myymälästä kotiovellesi.",
      },
    ],
  },
  "gou-plus": {
    title: "Gou+ -jäsenyys",
    subtitle: "0 € kuljetusmaksut suosikkipaikoistasi edullisella kuukausimaksulla.",
    sections: [
      {
        heading: "Säästä jokaisessa tilauksessa",
        body: "Gou+ -jäsenenä saat ilmaiset kuljetukset kampanjaan kuuluvista ravintoloista ja kaupoista sekä vaihtuvia jäsenetuja.",
      },
    ],
  },
  "gou-yrityksille": {
    title: "Ovikko Yrityksille",
    subtitle: "Helpot lounastilaukset, kokoustarjoilut ja yhteislaskutus tiimeille.",
    sections: [
      {
        heading: "Yksi kuukausilasku kirjanpitoon",
        body: "Yritystilillä työntekijät voivat tilata lounasta ja kokoustarjoiluja yrityksen budjetilla, ja taloushallinto saa yhden selkeän ALV-eritellyn koostelaskun.",
      },
    ],
  },
  "lahjakortit": {
    title: "Ovikko-lahjakortit",
    subtitle: "Anna lahjaksi hyvää ruokaa ja vapaa-aikaa.",
    sections: [
      {
        heading: "Digitaalinen lahjakortti heti sähköpostiin",
        body: "Ovikko-lahjakortti käy maksuvälineenä kaikissa palvelun ravintoloissa ja kaupoissa viidessä kaupungissa.",
      },
    ],
  },
  "tuki": {
    title: "Asiakastuki",
    subtitle: "Autamme nopeasti kaikissa tilauksiin, maksuihin ja toimituksiin liittyvissä kysymyksissä.",
    sections: [
      {
        heading: "Yhteydenotto",
        body: "Tavoitat suomenkielisen tukemme osoitteesta tuki@ovikko.fi joka päivä klo 09–23. Liitäthän viestiin tilauskoodisi (esim. #A42).",
      },
    ],
  },
  "media": {
    title: "Media & lehdistö",
    subtitle: "Tiedotteet, brändimateriaalit ja haastattelupyynnöt.",
    sections: [
      {
        heading: "Lehdistöyhteydet",
        body: "Median yhteydenotot ja kuvapyynnöt: media@ovikko.fi.",
      },
    ],
  },
  "yhteystiedot": {
    title: "Yhteystiedot",
    subtitle: "Ota yhteyttä Ovikko-tiimiin Helsingissä.",
    sections: [
      {
        heading: "Asiakaspalvelu & kumppanit",
        body: "Asiakastuki: tuki@ovikko.fi • Kauppiaat: kauppiaat@ovikko.fi • Lähetit: lahetit@ovikko.fi • Toimisto: Helsinki, Suomi.",
      },
    ],
  },
  "oiva": {
    title: "Oiva-elintarvikevalvontaraportit",
    subtitle: "Läpinäkyvä elintarvikehygienia Ruokaviraston Oiva-järjestelmän avulla.",
    sections: [
      {
        heading: "Mikä on Oiva?",
        body: "Oiva on Ruokaviraston koordinoima elintarvikevalvonnan tarkastustietojen julkistamisjärjestelmä. Voit tarkistaa kaikkien suomalaisten ravintoloiden ja elintarvikehuoneistojen ajantasaiset Oiva-raportit osoitteessa oivahymy.fi.",
      },
    ],
  },
  "ilmianna": {
    title: "Ilmianna ongelma",
    subtitle: "Luottamuksellinen kanava väärinkäytösten, turvallisuushavaintojen ja virheiden ilmoittamiseen.",
    sections: [
      {
        heading: "Miten ilmoitus käsitellään?",
        body: "Kaikki ilmoitukset osoitteeseen compliance@ovikko.fi käsitellään luottamuksellisesti ja viipymättä.",
      },
    ],
  },
  "alennuskoodit": {
    title: "Alennuskoodit ja kampanjat",
    subtitle: "Näin hyödynnät Ovikko-etukoodit tilauksessasi.",
    sections: [
      {
        heading: "Ensimmäinen tilaus 0 € kuljetuksella",
        body: "Uusille asiakkaille tarjoamme automaattisesti 0 € kuljetuskampanjan merkityissä toimipaikoissa.",
      },
    ],
  },
  "kehittajat": {
    title: "Kehittäjille & API",
    subtitle: "Moderni Python/Flask + REST API -rajapinta kassajärjestelmille ja verkkokaupoille.",
    sections: [
      {
        heading: "Kassaintegraatiot",
        body: "Ovikko tarjoaa dokumentoidun JSON-rajapinnan ruokalistojen synkronointiin, tilausten vastaanottoon ja reaaliaikaiseen saatavuuden hallintaan.",
      },
    ],
  },
  "tuoteturvallisuus": {
    title: "Tuoteturvallisuus ja takaisinvedot",
    subtitle: "Tiedotamme viranomaisten ilmoittamista elintarvike- ja tuotetakaisinvedoista viipymättä.",
    sections: [
      {
        heading: "Ajantasaiset takaisinvedot",
        body: "Jos olet ostanut tuotteen, jota koskee Ruokaviraston tai Tukesin takaisinveto, ota yhteyttä asiakastukeemme (tuki@ovikko.fi) täyden hyvityksen saamiseksi.",
      },
    ],
  },
  "saavutettavuus": {
    title: "Saavutettavuusseloste",
    subtitle: "Pyrimme takaamaan Ovikko-verkkopalvelun saavutettavuuden WCAG 2.1 AA -tason mukaisesti.",
    sections: [
      {
        heading: "Saavutettavuuspalaute",
        body: "Kehitämme palvelun kontrastia, näppäimistökäyttöä ja ruudunlukijatukea jatkuvasti. Jos havaitset puutteita, ilmoita niistä osoitteeseen tuki@ovikko.fi.",
      },
    ],
  },
  "kayttoehdot": {
    title: "Käyttöehdot",
    subtitle: "Selkeät pelisäännöt Ovikko-palvelun tilauksille, maksuille ja peruutuksille.",
    sections: [
      {
        heading: "Tilaukset ja hinnat",
        body: "Kaikki palvelussa esitetyt hinnat sisältävät Suomen arvonlisäveron (13,5 % elintarvikkeet ja lääkkeet, 25,5 % muut tuotteet ja palvelut). Kuljetuksen ALV määräytyy kuljettajan arvonlisäverovelvollisuuden mukaan.",
      },
      {
        heading: "Reklamaatiot",
        body: "Jos tilauksessa on virhe tai puute, ota yhteyttä asiakastukeen mahdollisimman pian toimituksen jälkeen.",
      },
    ],
  },
  "tietosuoja": {
    title: "Tietosuojaseloste",
    subtitle: "Käsittelemme henkilötietojasi EU:n tietosuoja-asetuksen (GDPR) mukaisesti.",
    sections: [
      {
        heading: "Mitä tietoja keräämme?",
        body: "Keräämme vain tilauksen toimittamiseen ja maksamiseen välttämättömät tiedot (nimi, toimitusosoite, yhteystiedot ja tilaushistoria). Emme myy henkilötietoja kolmansille osapuolille.",
      },
      {
        heading: "Oikeutesi",
        body: "Sinulla on oikeus tarkastaa, oikaista tai pyytää tietojesi poistamista ottamalla yhteyttä osoitteeseen tietosuoja@ovikko.fi.",
      },
    ],
  },
  "evasteet": {
    title: "Evästekäytäntö",
    subtitle: "Käytämme vain palvelun toiminnan ja turvallisen kirjautumisen kannalta välttämättömiä evästeitä.",
    sections: [
      {
        heading: "Välttämättömät evästeet",
        body: "Käytämme suojattuja HttpOnly-istuntoevästeitä kirjautumisen turvaamiseen sekä paikallista tallennustilaa ostoskorin sisällön säilyttämiseen.",
      },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(INFO_PAGES).map((slug) => ({ slug }));
}

export default async function InfoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = INFO_PAGES[slug];

  if (!page) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">
          <h1 className="text-2xl font-extrabold text-gray-900">
            Sivua ei löytynyt
          </h1>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#003da5] px-5 py-2.5 text-sm font-bold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Takaisin etusivulle
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#003da5] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Takaisin etusivulle
        </Link>

        <h1 className="mt-4 text-3xl font-black tracking-tight text-gray-900 sm:text-4xl">
          {page.title}
        </h1>
        <p className="mt-2 text-base text-gray-600">{page.subtitle}</p>

        <div className="mt-8 space-y-6">
          {page.sections.map((s) => (
            <section
              key={s.heading}
              className="rounded-2xl border border-gray-200/80 bg-gray-50/70 p-6"
            >
              <h2 className="text-lg font-extrabold text-[#002b75]">
                {s.heading}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">
                {s.body}
              </p>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}

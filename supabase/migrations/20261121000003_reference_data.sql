-- Reference data (Doc 04 §11). Institutions/sources below are real, but carry ONLY
-- identity facts (name, country, city, official domain). No program, tuition, deadline or
-- funding claims are seeded: those must come from ingestion or evidence-backed admin entry.

insert into public.countries (iso2, iso3, name, name_sq, region) values
('XK','XKX','Kosovo','Kosova','Europe'),('AL','ALB','Albania','Shqipëria','Europe'),('MK','MKD','North Macedonia','Maqedonia e Veriut','Europe'),
('RS','SRB','Serbia','Serbia','Europe'),('ME','MNE','Montenegro','Mali i Zi','Europe'),('AT','AUT','Austria','Austria','Europe'),
('DE','DEU','Germany','Gjermania','Europe'),('CH','CHE','Switzerland','Zvicra','Europe'),('CA','CAN','Canada','Kanadaja','Americas'),
('SI','SVN','Slovenia','Sllovenia','Europe'),('NL','NLD','Netherlands','Holanda','Europe'),('BE','BEL','Belgium','Belgjika','Europe'),
('FI','FIN','Finland','Finlanda','Europe'),('SE','SWE','Sweden','Suedia','Europe'),('DK','DNK','Denmark','Danimarka','Europe'),
('IT','ITA','Italy','Italia','Europe'),('FR','FRA','France','Franca','Europe'),('ES','ESP','Spain','Spanja','Europe'),
('PT','PRT','Portugal','Portugalia','Europe'),('IE','IRL','Ireland','Irlanda','Europe'),('GB','GBR','United Kingdom','Mbretëria e Bashkuar','Europe'),
('NO','NOR','Norway','Norvegjia','Europe'),('PL','POL','Poland','Polonia','Europe'),('CZ','CZE','Czechia','Çekia','Europe'),
('HU','HUN','Hungary','Hungaria','Europe'),('HR','HRV','Croatia','Kroacia','Europe'),('GR','GRC','Greece','Greqia','Europe'),
('TR','TUR','Türkiye','Turqia','Europe'),('EE','EST','Estonia','Estonia','Europe'),('LU','LUX','Luxembourg','Luksemburgu','Europe'),
('US','USA','United States','Shtetet e Bashkuara','Americas'),('JP','JPN','Japan','Japonia','Asia'),('KR','KOR','South Korea','Koreja e Jugut','Asia'),
('CN','CHN','China','Kina','Asia'),('SG','SGP','Singapore','Singapori','Asia'),('HK','HKG','Hong Kong','Hong Kongu','Asia'),
('AE','ARE','United Arab Emirates','Emiratet e Bashkuara Arabe','Asia'),('QA','QAT','Qatar','Katari','Asia'),('AU','AUS','Australia','Australia','Oceania'),
('NZ','NZL','New Zealand','Zelanda e Re','Oceania'),('IN','IND','India','India','Asia'),('IL','ISR','Israel','Izraeli','Asia')
on conflict do nothing;

insert into public.fields_of_study (code, parent_code, name, name_sq) values
('engineering',null,'Engineering','Inxhinieri'),('computing',null,'Computing','Informatikë')
on conflict do nothing;
insert into public.fields_of_study (code, parent_code, name, name_sq) values
('computer_science','computing','Computer Science','Shkenca Kompjuterike'),('software_engineering','computing','Software Engineering','Inxhinieri Softuerike'),
('artificial_intelligence','computing','Artificial Intelligence','Inteligjencë Artificiale'),('data_science','computing','Data Science','Shkenca e të Dhënave'),
('cybersecurity','computing','Cybersecurity','Siguri Kibernetike'),('computer_engineering','engineering','Computer Engineering','Inxhinieri Kompjuterike'),
('aerospace_engineering','engineering','Aerospace Engineering','Inxhinieri Hapësinore'),('electrical_engineering','engineering','Electrical Engineering','Inxhinieri Elektrike'),
('robotics','engineering','Robotics','Robotikë'),('mechanical_engineering','engineering','Mechanical Engineering','Inxhinieri Mekanike'),
('mathematics',null,'Mathematics','Matematikë'),('physics',null,'Physics','Fizikë')
on conflict do nothing;

insert into public.opportunity_categories (code, name, name_sq) values
('summer_school','Summer school','Shkollë verore'),('summer_camp','Summer camp','Kamp veror'),('exchange','Exchange','Shkëmbim'),
('technology_camp','Technology camp','Kamp teknologjie'),('internship','Internship','Praktikë'),('research','Research program','Program kërkimor'),
('stem_competition','STEM competition','Garë STEM'),('coding_competition','Coding competition','Garë programimi'),('olympiad','Olympiad','Olimpiadë'),
('hackathon','Hackathon','Hakaton'),('leadership','Leadership program','Program lidershipi'),('volunteering','Volunteering','Vullnetarizëm'),
('academic_program','Academic program','Program akademik'),('youth_conference','Youth conference','Konferencë rinore'),
('certification','Certification','Certifikim'),('mentorship','Mentorship','Mentorim'),('aerospace','Aerospace & space','Hapësirë & aviacion'),('other','Other','Tjetër')
on conflict do nothing;

-- Official source registry. DISABLED until the owner reviews each source's terms and the
-- exact feed/listing URL (Doc 09 §2). Enable in Admin → Sources.
insert into public.sources (name, provider_name, domain, base_url, source_type, authority, access_method, item_kind, country_code, terms_review_status, enabled, notes) values
('DAAD scholarship database','DAAD','daad.de','https://www.daad.de/en/','scholarship_provider','official_primary','html','scholarship','DE','pending',false,'Confirm the listing URL and terms before enabling.'),
('OeAD / Study in Austria','OeAD','oead.at','https://oead.at/en/','government','official_primary','html','scholarship','AT','pending',false,'Austrian agency for education and internationalisation.'),
('Erasmus+ (European Commission)','European Commission','erasmus-plus.ec.europa.eu','https://erasmus-plus.ec.europa.eu/','international_organization','official_primary','html','opportunity',null,'pending',false,'Youth opportunities and calls.'),
('European Youth Portal','European Union','youth.europa.eu','https://youth.europa.eu/','international_organization','official_primary','html','opportunity',null,'pending',false,null),
('UWC (United World Colleges)','UWC','uwc.org','https://www.uwc.org/','nonprofit','official_primary','html','opportunity',null,'pending',false,'National committee selection; check Kosovo committee availability.'),
('EduCanada','Government of Canada','educanada.ca','https://www.educanada.ca/','government','official_primary','html','scholarship','CA','pending',false,null),
('Swiss Government Excellence Scholarships','SERI (Switzerland)','sbfi.admin.ch','https://www.sbfi.admin.ch/','government','official_primary','html','scholarship','CH','pending',false,'Mostly postgraduate; record degree level carefully.'),
('CMEPIUS (Slovenia)','CMEPIUS','cmepius.si','https://www.cmepius.si/','government','official_primary','html','scholarship','SI','pending',false,null),
('Ministry of Education, Kosovo (MASHTI)','MASHTI','rks-gov.net','https://masht.rks-gov.net/','government','official_primary','html','scholarship','XK','pending',false,'Kosovo government scholarships and announcements.')
on conflict do nothing;

insert into public.universities (name, slug, country_code, city, website_url, institution_type, is_public, verification_status) values
('TU Wien','tu-wien','AT','Vienna','https://www.tuwien.at','technical_university',true,'unverified'),
('University of Vienna','university-of-vienna','AT','Vienna','https://www.univie.ac.at','university',true,'unverified'),
('Graz University of Technology','tu-graz','AT','Graz','https://www.tugraz.at','technical_university',true,'unverified'),
('University of Graz','university-of-graz','AT','Graz','https://www.uni-graz.at','university',true,'unverified'),
('Technical University of Munich','tum','DE','Munich','https://www.tum.de','technical_university',true,'unverified'),
('RWTH Aachen University','rwth-aachen','DE','Aachen','https://www.rwth-aachen.de','technical_university',true,'unverified'),
('Constructor University','constructor-university','DE','Bremen','https://constructor.university','university',false,'unverified'),
('ETH Zurich','eth-zurich','CH','Zurich','https://ethz.ch','technical_university',true,'unverified'),
('EPFL','epfl','CH','Lausanne','https://www.epfl.ch','technical_university',true,'unverified'),
('University of Toronto','university-of-toronto','CA','Toronto','https://www.utoronto.ca','university',true,'unverified'),
('University of Waterloo','university-of-waterloo','CA','Waterloo','https://uwaterloo.ca','university',true,'unverified'),
('University of British Columbia','ubc','CA','Vancouver','https://www.ubc.ca','university',true,'unverified'),
('McGill University','mcgill','CA','Montreal','https://www.mcgill.ca','university',true,'unverified'),
('University of Ljubljana','university-of-ljubljana','SI','Ljubljana','https://www.uni-lj.si','university',true,'unverified'),
('Delft University of Technology','tu-delft','NL','Delft','https://www.tudelft.nl','technical_university',true,'unverified')
on conflict do nothing;

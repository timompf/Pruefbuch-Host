"""Erfundener Notifier-Inspire-Export (Zip) für die Tests des Inspire-Imports (Task E1).

Bildet nur den Aufbau eines echten Exports nach (configuration.xml mit Zonen, logischer Hierarchie und Steckplätzen,
labels.xml mit Texten je uid, pointdetails.xml). Alle Namen, Texte und Nummern sind erfunden.

Inhalt: Zentrale 1, Ringmodul in Steckplatz 7 mit 2 Ringen; 5 Melder, 1 Handmelder (MCP), 2 Signalgeber, 1 Klappenausgang
(DAMPER_OUTPUT); FARE/FRE-Modul mit Keysafe, FAT/FBF-Modul, Ladeteil mit Akku „NP38-12“.

Aufruf: python3 tests/helfer/inspire_beispiel.py   → schreibt tests/beispieldaten/inspire_export.zip
Als Modul: erzeuge(mit_labels=True, mit_io=False) → Bytes der Zip-Datei (mit_io: zusätzlich ein Ein-/Ausgabemodul der Zentrale).
"""
import io, os, re, zipfile

NS = ('xmlns:p4="Fusion/ConfigurationSchemas/Fire_Domain_Types" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
      'xmlns:xsd="http://www.w3.org/2001/XMLSchema"')

# Zonen: (art, id, uid, text)
ZONEN = [
    ("detection_zone", 1, "a0000000000000000000000000000z01", "Testhaus EG Flur"),
    ("detection_zone", 2, "a0000000000000000000000000000z02", "Testhaus OG Büros"),
    ("detection_zone", 3, "a0000000000000000000000000000z03", "Testhaus Handmelder"),
    ("alarm_zone", 201, "a0000000000000000000000000000a01", "Testhaus Signalgeber"),
    ("control_zone", 50, "a0000000000000000000000000000c01", "Testhaus Klappen"),
]

# Ringteilnehmer: (ring, art, adresse, type_code, element, zone-uid, nr, uid außen, uid innen, ort, extra)
#   art „sensor“ oder „module“; element = inneres Element (NFXI-OPT, MCP, M701 …); extra bei M701: (kanal, art, wert)
P = [
    (1, "sensor", 1, "CLIP-OPT", "NFXI-OPT", "z01", 1, "s101", "i101", "Raum 0.01", None),
    (1, "sensor", 2, "CLIP-MULTI", "NFXI-SMT2", "z01", 2, "s102", "i102", "Raum 0.02", None),
    (1, "sensor", 3, "CLIP-HEAT", "NFXI-TDIFF", "z02", 1, "s103", "i103", "Teeküche 1.01", None),
    (1, "module", 1, "CLIP-MCP", "MCP", "z03", 1, "m101", "j101", "Ausgang Ost", None),
    (1, "module", 90, "CLIP-OUTPUT", "M701", "a01", 1, "m190", "j190", "Sirene EG", (1, "alarm_output", "SOUNDER")),
    (2, "sensor", 1, "CLIP-OPT", "NFXI-OPT", "z02", 2, "s201", "i201", "Raum 1.02", None),
    (2, "sensor", 2, "CLIP-OPT", "NFXI-OPT", "z02", 3, "s202", "i202", "Raum 1.03", None),
    (2, "module", 90, "CLIP-OUTPUT", "M701", "a01", 2, "m290", "j290", "Sirene OG", (1, "alarm_output", "SOUNDER")),
    (2, "module", 91, "CLIP-OUTPUT", "M701", "c01", 1, "m291", "j291", "Klappe Lüftung OG", (1, "fire_protection_output", "DAMPER_OUTPUT")),
]


def _uid(k):
    return ("b" + k).ljust(32, "0")


def _pid(ring, art, adr, kanal=0):
    # Aufbau wie im echten Export: Zentrale, Steckplatz, Ring, Art (1 Sensor, 2 Modul), Adresse, Kanal
    return str((0x01 << 56) | (0x01 << 48) | (0x07 << 40) | (ring << 32) | ((1 if art == "sensor" else 2) << 24) | (adr << 16) | (kanal << 8))


def _sensor(t):
    ring, art, adr, tc, el, z, nr, ua, ui, ort, x = t
    pid = _pid(ring, art, adr)
    return f"""<sensor id="{pid}" uid="{_uid(ua)}" type="SENSOR">
  <address>{adr}</address><brand /><model /><serial_number /><family /><blink_mode>BLINK_OFF</blink_mode>
  <type_code>{tc}</type_code><remote_LED>FOLLOW_SENSOR_LED</remote_LED>
  <{el} id="{pid}" uid="{_uid(ui)}" type="FIRE SENSOR"><number_in_zone>{nr}</number_in_zone><confirmation_inhibit_enable>false</confirmation_inhibit_enable>
    <time_block_id>0</time_block_id><sensitivity><default_profile uid="{_uid('prof')}"><description>Standard</description><normal><alarm_level>3</alarm_level></normal></default_profile></sensitivity>
  </{el}>
</sensor>"""


def _module(t):
    ring, art, adr, tc, el, z, nr, ua, ui, ort, x = t
    pid = _pid(ring, art, adr)
    if el == "MCP":
        innen = f"""<MCP id="{pid}" uid="{_uid(ui)}" type="MANUAL CALL POINT"><number_in_zone>{nr}</number_in_zone><manual_call_point_delay>true</manual_call_point_delay></MCP>"""
    else:
        kanal, ka, wert = x
        cid = _pid(ring, art, adr, kanal)
        if ka == "alarm_output":
            k = f"""<alarm_output id="{cid}" uid="{_uid(ui)}" type="ALARM OUTPUT"><number_in_zone>{nr}</number_in_zone><alarm_output_type>{wert}</alarm_output_type><output_channel_profile_id>1</output_channel_profile_id></alarm_output>"""
        else:
            k = f"""<fire_protection_output id="{cid}" uid="{_uid(ui)}" type="FIRE PROTECTION OUTPUT"><number_in_zone>{nr}</number_in_zone><fire_protection_type>{wert}</fire_protection_type><output_channel_profile_id>5</output_channel_profile_id></fire_protection_output>"""
        innen = f"""<M701 channel_id="{kanal}" address="{adr}"><is_monitored>false</is_monitored>{k}</M701>"""
    return f"""<module id="{pid}" uid="{_uid(ua)}" type="MODULE">
  <address>{adr}</address><brand /><model /><serial_number /><family /><blink_mode>BLINK_OFF</blink_mode>
  <type_code>{tc}</type_code>{innen}
</module>"""


def _loop(ring):
    ds = "\n".join(_sensor(t) if t[1] == "sensor" else _module(t) for t in P if t[0] == ring)
    return f"""<loop uid="{_uid('loop%d' % ring)}" id="{ring}" protocol="CLIP"><resistance unit="mOhm">40</resistance>
  <blink_mode><sensor>BLINK_RED</sensor><module>BLINK_RED</module></blink_mode>
  <devices xmlns="Fusion/ConfigurationSchemas/Notifier_Loop_Types">{ds}</devices></loop>"""


IO = """<input_output_module uid="{u}" description="E/A-Modul">
  <slot>6</slot><serial_number>0</serial_number><hardware_index>1</hardware_index><type>INPUT_OUTPUT</type>
  <user_settings>
    <channel channel_id="1"><control_output id="72057594037936936" uid="{c1}" type="CONTROL OUTPUT"><number_in_zone>2</number_in_zone>
      <physical_output_type>SWITCHED_OUTPUT</physical_output_type><output_channel_profile_id>4</output_channel_profile_id></control_output></channel>
    <channel channel_id="4"><input><normally_closed>false</normally_closed>
      <mcp_input id="72057594037937936" uid="{c4}" type="MCP INPUT"><number_in_zone>1</number_in_zone><mcp_input_delay>true</mcp_input_delay></mcp_input>
      <monitoring>UNMONITORED</monitoring></input></channel>
  </user_settings>
</input_output_module>"""


def configuration(mit_io=False):
    """configuration.xml: Attribute id/uid/type tragen wie im echten Export das Präfix p4: (außer loop@id, channel_id, address)."""
    x = _configuration(mit_io)
    x = re.sub(r' (uid|type|description)="', r' p4:\1="', x)
    return re.sub(r'<(?!loop )([A-Za-z0-9_-]+)([^>]*?) id="', r'<\1\2 p4:id="', x)


def _configuration(mit_io=False):
    zonen = []
    for art, zid, uid, text in ZONEN:
        typ = {"detection_zone": "DETECTION", "alarm_zone": "ALARM", "control_zone": "CONTROL"}[art]
        zonen.append(f'<{art} id="{zid}" uid="{uid}"><type>{typ}</type><designation /><label>{text}</label><areaid>1</areaid></{art}>')
    if mit_io:
        zonen.append('<detection_zone id="9" uid="a0000000000000000000000000000z09"><type>DETECTION</type><designation /><label>Eingänge</label><areaid>1</areaid></detection_zone>')
        zonen.append('<control_zone id="51" uid="a0000000000000000000000000000c02"><type>CONTROL</type><designation /><label>Türsteuerung</label><areaid>1</areaid></control_zone>')
    hier = []
    zuid = {k[-3:]: u for _, _, u, _ in ZONEN for k in [u]}
    for _, _, u, _ in ZONEN:
        punkte = "".join(f"<point><uid>{_uid(t[8])}</uid></point>" for t in P if zuid.get(t[5]) == u)
        hier.append(f"<zone><uid>{u}</uid>{punkte}</zone>")
    if mit_io:
        hier.append(f"<zone><uid>a0000000000000000000000000000z09</uid><point><uid>{_uid('io4')}</uid></point></zone>")
        hier.append(f"<zone><uid>a0000000000000000000000000000c02</uid><point><uid>{_uid('io1')}</uid></point></zone>")
    io_ = IO.format(u=_uid("iomod"), c1=_uid("io1"), c4=_uid("io4")) if mit_io else ""
    return f"""﻿<?xml version="1.0" encoding="utf-8"?>
<configuration {NS} p4:configuration_version="v1.0" xmlns="Fusion/ConfigurationSchemas/Fire_Panel">
  <p4:schema_version><p4:major>1</p4:major><p4:minor>0</p4:minor><p4:patch>0</p4:patch></p4:schema_version>
  <site p4:uid="{_uid('site')}">
    <id>1</id><name>Beispielobjekt</name>
    <zones>{''.join(zonen)}</zones>
    <logical_hierarchy><site><uid>{_uid('site')}</uid><building><uid>{_uid('geb')}</uid><managed_area><uid>{_uid('ma')}</uid>
      <fire_panel><uid>{_uid('panel')}</uid></fire_panel>{''.join(hier)}
    </managed_area></building></site></logical_hierarchy>
    <panels>
      <GLSS_panel p4:uid="{_uid('panel')}">
        <id>1,TEST0000001</id><type>NOTIFIER INSPIRE</type>
        <modules>
          <main_cpu_module uid="{_uid('cpu')}" description="Main CPU"><slot>2</slot><serial_number>0</serial_number><hardware_index>1</hardware_index><type>MAIN_CPU</type></main_cpu_module>
          <fire_loop_modules>
            <S200_loop_module uid="{_uid('lm')}"><slot>7</slot><serial_number>0</serial_number><hardware_index>1</hardware_index><type>NOTIFIER_EMEA_2_LOOP</type>
              <user_settings>{_loop(1)}{_loop(2)}</user_settings>
            </S200_loop_module>
          </fire_loop_modules>
          <charger_module uid="{_uid('chg')}" description="Ladeteil"><slot>1</slot><serial_number>0</serial_number><hardware_index>1</hardware_index><type>CHARGER</type>
            <user_settings><charger id="72057594037929936" uid="{_uid('chg')}" type="CHARGER" />
              <backup_power_source><battery_set id="72057594037930936" uid="{_uid('bat')}" type="BATTERY_SET"><identifier>NP38-12</identifier><life_monitoring>Enable</life_monitoring></battery_set></backup_power_source>
            </user_settings></charger_module>
          <fare_fre_module uid="{_uid('fare')}" description="ÜE Test"><slot>3</slot><serial_number>0</serial_number><hardware_index>1</hardware_index><type>FARE</type>
            <user_settings><channels>
              <fare_output id="72057594037931936" uid="{_uid('fo')}" type="FIRE ROUTING OUTPUT"><output_channel_profile_id>6</output_channel_profile_id></fare_output>
              <fare_input id="72057594037932936" uid="{_uid('fi')}" type="CONFIRMATION INPUT" />
              <fre_output id="72057594037933936" uid="{_uid('ro')}" type="FAULT ROUTING OUTPUT" />
              <keysafe id="72057594037934936" uid="{_uid('ks')}" type="KEYSAFE" />
            </channels></user_settings></fare_fre_module>
          <fat_fbf_module uid="{_uid('fat')}"><slot>4</slot><serial_number>0</serial_number><hardware_index>1</hardware_index><type>FAT_FBF</type>
            <user_settings><serial_port><NF400_port id="72057594037935936" uid="{_uid('port')}" type="SERIAL_PORT"><physical_port_type>RS232</physical_port_type>
              <application_settings><protocol>TPP-NF400</protocol><connected_panel_type>FAT</connected_panel_type></application_settings></NF400_port></serial_port></user_settings>
          </fat_fbf_module>
          {io_}
        </modules>
      </GLSS_panel>
    </panels>
  </site>
</configuration>
"""


def labels(mit_io=False):
    L = [f'<label uid="{_uid("site")}" id="1" type="SITE">Beispielobjekt</label>',
         f'<label uid="{_uid("panel")}" id="72057594037928936" type="FIRE_PANEL">Zentrale 1</label>']
    for art, zid, uid, text in ZONEN:
        typ = {"detection_zone": "DETECTION", "alarm_zone": "ALARM", "control_zone": "CONTROL"}[art]
        L.append(f'<label uid="{uid}" id="{zid}" type="{typ}">{text}</label>')
    for t in P:
        if t[1] == "sensor":
            L.append(f'<label uid="{_uid(t[7])}" id="{_pid(t[0], t[1], t[2])}" type="SENSOR">{t[9]}</label>')
        else:
            L.append(f'<label uid="{_uid(t[7])}" id="{_pid(t[0], t[1], t[2])}" type="MODULE">{t[9]}</label>')
            if t[10]:
                typ = "ALARM OUTPUT" if t[10][1] == "alarm_output" else "FIRE PROTECTION OUTPUT"
                L.append(f'<label uid="{_uid(t[8])}" id="{_pid(t[0], t[1], t[2], 1)}" type="{typ}">{t[9]}</label>')
    if mit_io:
        L.append(f'<label uid="{_uid("io1")}" id="72057594037936936" type="CONTROL OUTPUT">Tür Treppenhaus</label>')
        L.append(f'<label uid="{_uid("io4")}" id="72057594037937936" type="MCP INPUT">Sabotage Testdepot</label>')
    L.append(f'<label uid="{_uid("leer")}" />')
    return ('﻿<?xml version="1.0" encoding="utf-8" ?>\n<labels ' + NS + ' xmlns="Fusion/ConfigurationSchemas/CustomerTexts">\n    '
            + "\n    ".join(L) + "\n</labels>\n")


def pointdetails():
    x = "".join(f"<point_details><point_id>{_pid(t[0], t[1], t[2])}</point_id><number_in_zone>{t[6]}</number_in_zone>"
                f"<type_code>{t[3]}</type_code></point_details>" for t in P)
    return f"<root>{x}</root>\n"


def erzeuge(mit_labels=True, mit_io=False):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("configuration.xml", configuration(mit_io).encode("utf-8"))
        if mit_labels:
            z.writestr("labels.xml", labels(mit_io).encode("utf-8"))
        z.writestr("pointdetails.xml", pointdetails().encode("utf-8"))
        z.writestr("images/", b"")
    return b.getvalue()


if __name__ == "__main__":
    ziel = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "beispieldaten", "inspire_export.zip")
    with open(ziel, "wb") as f:
        f.write(erzeuge())
    print(ziel)

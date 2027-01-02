"""Import local J2000 ephemerides into a separate STK 13 process and obtain umbra intervals."""
import json
import math


def sample_intervals(intervals, step, stop):
    """A point on an interval's left edge is dark. Its right edge is lit."""
    if any(not math.isfinite(a+b) or a > b for group in intervals for a,b in group):
        raise ValueError("Invalid STK lighting interval")
    return [[int(not any(a <= t+step/2 < b for a,b in group)) for group in intervals]
            for t in range(0,stop,step)]


def stk_lighting(folder, names, epoch, step, stop, mode):
    if mode == "desktop":
        from agi.stk13.stkdesktop import STKDesktop
        app = STKDesktop.StartApplication(visible=True, userControl=True)
    else:
        from agi.stk13.stkengine import STKEngine
        app = STKEngine.StartApplication(noGraphics=True)
    try:
        root = app.Root if mode == "desktop" else app.NewObjectRoot()
        root.NewScenario("CubeSat_Mission")
        scenario = root.CurrentScenario
        root.UnitPreferences.SetCurrentUnit("DateFormat","UTCG")
        scenario.SetTimePeriod(epoch, "1 Jan 2026 03:00:00.000")
        scenario.Epoch = epoch
        for name in names:
            root.ExecuteCommand(f"New / */Satellite {name}")
            path = folder / (name+".e")
            root.ExecuteCommand(f'SetState */Satellite/{name} File "{path}"')
        root.UnitPreferences.SetCurrentUnit("DateFormat","EpSec")
        intervals = []
        for name in names:
            sat = root.GetObjectFromPath("Satellite/"+name)
            provider = sat.DataProviders.GetDataPrvIntervalFromPath("Lighting Times/Umbra")
            data = provider.Exec(0.0, float(stop)).DataSets
            spans = []
            if data.Count:
                starts = data.GetDataSetByName("Start Time").GetValues()
                ends = data.GetDataSetByName("Stop Time").GetValues()
                spans = list(zip(map(float,starts),map(float,ends),strict=True))
            intervals.append(spans)
        flags = sample_intervals(intervals,step,stop)
        (folder/"umbra.json").write_text(json.dumps(dict(zip(names,intervals)),indent=2))
        root.UnitPreferences.SetCurrentUnit("DateFormat","UTCG")
        root.SaveScenarioAs(str(folder/"CubeSat_Mission.sc"))
        if mode == "desktop":
            root.Rewind()
        return flags
    finally:
        if mode == "engine":
            app.ShutDown()

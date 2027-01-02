function [out, report, folder] = run_mission(mode, makePlot)
% RUN_MISSION Run Python, verify every sample in MATLAB and plot the results.
% run_mission() uses analytical lighting. run_mission('desktop') uses STK 13.
if nargin < 1, mode = 'offline'; end
if nargin < 2, makePlot = true; end
switch char(mode)
    case 'offline', flag = '';
    case 'desktop', flag = ' --stk desktop';
    case 'engine', flag = ' --stk engine';
    otherwise, error('Choose offline, desktop or engine.');
end
here = fileparts(mfilename('fullpath'));
previous = pwd;
cleanup = onCleanup(@() cd(previous));
cd(here);
[~, name] = fileparts(tempname);
name = ['mission-run-' name];
folder = fullfile(here,name);
if ispc, python = 'python'; else, python = 'python3'; end
[status, message] = system([python ' mission.py --out "' name '"' flag]);
if status ~= 0, error('Python mission failed. %s',message); end
fprintf('%s\n',message);
check_replay(folder);
[out, report] = cube_power(fullfile(folder,'replay.json'),makePlot);
if strcmp(mode,'offline')
    reference = cube_power(fullfile(here,'mission.json'),false);
    assert(max(abs(reference(:)-out(:)))<1e-7,'Independent illumination differs');
end
end

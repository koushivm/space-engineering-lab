function delta = check_replay(folder)
% Compare every state against mission.py with the same illumination samples.
here = fileparts(mfilename('fullpath'));
if nargin<1, folder=fullfile(here,'mission-output'); end
x = cube_power(fullfile(folder,'replay.json'),false);
ref = dlmread(fullfile(folder,'power.csv'),',',1,0);
assert(isequal(size(x),size(ref)),'CSV dimensions differ');
delta = max(abs(x(:)-ref(:)));
assert(delta < 1e-7,'MATLAB/Python mismatch');
fprintf('All %d samples match. Max absolute difference %.4g\n',size(x,1),delta);
end

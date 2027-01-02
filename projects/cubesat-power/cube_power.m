function [out, report] = cube_power(filename, makePlot)
% Three-vehicle energy and HCW simulation. No MATLAB toolboxes required.
% cube_power() or cube_power('mission-output/replay.json',true)
if nargin < 1, filename = fullfile(fileparts(mfilename('fullpath')),'mission.json'); end
if nargin < 2, makePlot = true; end
payload = jsondecode(fileread(filename));
if isfield(payload,'inputs'), p = payload.inputs; else, p = payload; end
fields = fieldnames(jsondecode(fileread(fullfile(fileparts(mfilename('fullpath')),'mission.json'))));
for i = 1:numel(fields)
    value = p.(fields{i});
    assert(isnumeric(value) && isscalar(value) && isfinite(value) && value >= 0 && value <= 1e6,'Invalid input');
end
dt = 10; h = dt/3600; time = (0:dt:10800)'; count = numel(time);
release = [0 p.releaseA_s p.releaseB_s];
assert(all(diff(release)>0) && all(mod(release,dt)==0) && release(3)<time(end),'Invalid release times');
eta = p.efficiency; cap = [p.mother_Wh p.child_Wh p.child_Wh];
assert(all(cap>0) && eta>0 && eta<=1 && max([p.mother_pct p.child_pct p.reserve_pct])<=100,'Check batteries');
assert(p.altitude_km>=160 && p.altitude_km<=2000 && p.inclination_deg<=180 && p.separation_m_s<=0.5,'Check orbit');
stored = cap.*[p.mother_pct p.child_pct p.child_pct]/100;
deployed = [true false false]; missed = 0; wasted = 0; transfer = 0;
R = 6378.137; r = R+p.altitude_km; n = sqrt(398600.4418/r^3);
sun = [cosd(281.5)*cosd(-23), sind(281.5)*cosd(-23), sind(-23)];
light = ones(count-1,3); sep = zeros(count,3);
for j = 1:3
    speeds = [0 1 -1]*p.separation_m_s/1000;
    q = n*max(time-release(j),0);
    sep(:,j) = 1000*abs(speeds(j))/n*hypot(2*(1-cos(q)),4*sin(q)-3*q);
    t = time(1:end-1)+dt/2; q = n*max(t-release(j),0);
    x = r+2*speeds(j)*(1-cos(q))/n; y = speeds(j)*(4*sin(q)-3*q)/n;
    u = x.*cos(n*t)-y.*sin(n*t); v = x.*sin(n*t)+y.*cos(n*t);
    projection = [u v*cosd(p.inclination_deg) v*sind(p.inclination_deg)]*sun';
    light(:,j) = double(projection>=0 | x.^2+y.^2-projection.^2>=R^2);
end
if isfield(payload,'light')
    light = double(payload.light);
    assert(isequal(size(light),[count-1 3]) && all(ismember(light(:),[0 1])),'Check replay lighting');
end
out = zeros(count,16);
for k = 1:count
    free = time(k)>=release;
    for j = 2:3
        if time(k)==release(j) && stored(j)>=p.deploy_Wh
            stored(j) = stored(j)-p.deploy_Wh;
            deployed(j) = true;
        end
    end
    flags = light(min(k,count-1),:);
    solar = flags.*deployed.*[p.mother_W p.child_W p.child_W];
    demand = [p.bus_W p.standby_W+(p.active_W-p.standby_W)*free(2:3)];
    available = max(0,solar(1)-demand(1)+stored(1)*eta/h);
    want = (~free(2:3)).*min(p.port_W,demand(2:3)+(cap(2:3)-stored(2:3))/(eta*h));
    ports = max(0,want*min(1,available/max(sum(want),eps)));
    out(k,:) = [time(k) 100*stored./cap flags ports deployed(2:3) missed wasted transfer sep(k,2:3)];
    if k==count, break; end
    transfer = transfer+sum(ports)*h;
    net = (solar+[-sum(ports) ports]-demand)*h;
    accepted = min(max(net,0),(cap-stored)/eta);
    delivered = min(max(-net,0),stored*eta);
    wasted = wasted+sum(max(net,0)-accepted);
    missed = missed+sum(max(-net,0)-delivered);
    stored = min(cap,max(0,stored+accepted*eta-delivered/eta));
end
report = struct('min_pct',min(out(:,2:4),[],1),'final_pct',out(end,2:4), ...
    'unmet_Wh',missed,'curtailed_Wh',wasted,'transfer_Wh',transfer, ...
    'reserve_ok',all(min(out(:,2:4),[],1)>=p.reserve_pct));
if makePlot
    figure('Name','CubeSat mission');
    subplot(3,1,1); plot(time/60,out(:,2:4),'LineWidth',1.5); grid on;
    hold on; plot([0 180],[p.reserve_pct p.reserve_pct],'k--'); ylim([0 101]);
    legend('MotherSat','ChildSat A','ChildSat B','Reserve'); ylabel('Charge (%)');
    subplot(3,1,2); stairs(time/60,out(:,8:9),'LineWidth',1.3); grid on; ylabel('Port power (W)');
    subplot(3,1,3); plot(time/60,out(:,15:16)); grid on; ylabel('Range (m)'); xlabel('Elapsed time (min)');
end
end

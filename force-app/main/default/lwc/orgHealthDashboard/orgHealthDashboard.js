import { LightningElement, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getOrgLimits from '@salesforce/apex/OrgHealthController.getOrgLimits';
import getMetadataStats from '@salesforce/apex/OrgHealthController.getMetadataStats';
import saveSnapshot from '@salesforce/apex/OrgHealthController.saveSnapshot';
import getSnapshotHistory from '@salesforce/apex/OrgHealthController.getSnapshotHistory';

const COLUMNS = [
    { label: 'Snapshot Date', fieldName: 'CreatedDate__c', type: 'date',
      typeAttributes: { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' } },
    { label: 'Health Score', fieldName: 'HealthScore__c', type: 'number' },
    { label: 'API Limit %', fieldName: 'ApiLimitPercent__c', type: 'number',
      typeAttributes: { minimumFractionDigits: 1, maximumFractionDigits: 1 } },
    { label: 'SOQL Limit %', fieldName: 'SoqlLimitPercent__c', type: 'number' },
    { label: 'Active Flows', fieldName: 'ActiveFlows__c', type: 'number' },
    { label: 'Custom Objects', fieldName: 'CustomObjects__c', type: 'number' }
];

export default class OrgHealthDashboard extends LightningElement {
    @track isLoading = true;
    @track hasError = false;
    @track errorMessage = '';
    @track limitTiles = [];
    @track metadataTiles = [];
    @track snapshots = [];
    @track healthScore = 0;

    columns = COLUMNS;

    connectedCallback() {
        this.loadData();
    }

    handleRefresh() {
        this.loadData();
    }

    async loadData() {
        this.isLoading = true;
        this.hasError = false;
        try {
            const [limits, meta, history] = await Promise.all([
                getOrgLimits(),
                getMetadataStats(),
                getSnapshotHistory()
            ]);
            this.buildLimitTiles(limits);
            this.buildMetadataTiles(meta);
            this.snapshots = history;
            this.calculateHealthScore(limits);
            await saveSnapshot({ healthScore: this.healthScore, limitsJson: JSON.stringify(limits), metaJson: JSON.stringify(meta) });
        } catch (e) {
            this.hasError = true;
            this.errorMessage = e.body ? e.body.message : e.message;
        } finally {
            this.isLoading = false;
        }
    }

    buildLimitTiles(limits) {
        const keyLimits = [
            { key: 'DailyApiRequests', label: 'Daily API Requests' },
            { key: 'DailyAsyncApexExecutions', label: 'Async Apex Executions' },
            { key: 'DailyBulkApiRequests', label: 'Bulk API Requests' },
            { key: 'DailyDurableStreamingApiEvents', label: 'Streaming Events' },
            { key: 'HourlyTimeBasedWorkflow', label: 'Hourly Time-Based WF' },
            { key: 'SingleEmail', label: 'Single Emails' }
        ];
        this.limitTiles = keyLimits.map(k => {
            const lim = limits[k.key] || { Max: 1, Remaining: 1 };
            const used = lim.Max - lim.Remaining;
            const percent = Math.round((used / lim.Max) * 100);
            return {
                label: k.label,
                used, max: lim.Max, percent,
                variant: percent >= 80 ? 'expired' : 'base',
                cardClass: percent >= 80
                    ? 'slds-box slds-theme_error'
                    : percent >= 60
                        ? 'slds-box slds-theme_warning'
                        : 'slds-box slds-theme_success'
            };
        });
    }

    buildMetadataTiles(meta) {
        this.metadataTiles = Object.entries(meta).map(([label, count]) => ({ label, count }));
    }

    calculateHealthScore(limits) {
        const weights = ['DailyApiRequests', 'DailyAsyncApexExecutions', 'DailyBulkApiRequests'];
        let totalPenalty = 0;
        weights.forEach(k => {
            const lim = limits[k] || { Max: 1, Remaining: 1 };
            const percent = ((lim.Max - lim.Remaining) / lim.Max) * 100;
            if (percent >= 80) totalPenalty += 20;
            else if (percent >= 60) totalPenalty += 10;
        });
        this.healthScore = Math.max(0, 100 - totalPenalty);
    }

    get healthScoreClass() {
        if (this.healthScore >= 80) return 'slds-text-color_success';
        if (this.healthScore >= 50) return 'slds-text-color_warning';
        return 'slds-text-color_error';
    }

    get healthLabel() {
        if (this.healthScore >= 80) return '✅ Healthy — No immediate concerns';
        if (this.healthScore >= 50) return '⚠️ Moderate — Some limits approaching threshold';
        return '🚨 Critical — Immediate attention required';
    }
}

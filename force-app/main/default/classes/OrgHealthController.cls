/**
 * OrgHealthController
 * Retrieves governor limits and metadata stats using Tooling API & Limits API.
 * Author: Sagar Vyas | sf-sagarvyas
 */
public with sharing class OrgHealthController {

    @AuraEnabled(cacheable=false)
    public static Map<String, Object> getOrgLimits() {
        String endpoint = URL.getOrgDomainUrl().toExternalForm()
            + '/services/data/v59.0/limits';
        HttpRequest req = new HttpRequest();
        req.setEndpoint(endpoint);
        req.setMethod('GET');
        req.setHeader('Authorization', 'Bearer ' + UserInfo.getSessionId());
        req.setHeader('Content-Type', 'application/json');

        Http http = new Http();
        HttpResponse res = http.send(req);
        if (res.getStatusCode() != 200) {
            throw new AuraHandledException('Limits API Error: ' + res.getBody());
        }
        return (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
    }

    @AuraEnabled(cacheable=false)
    public static Map<String, Integer> getMetadataStats() {
        Map<String, Integer> stats = new Map<String, Integer>();

        // Custom Objects
        stats.put('Custom Objects', [SELECT COUNT() FROM EntityDefinition WHERE IsCustomizable = true AND KeyPrefix != null]);

        // Active Flows
        stats.put('Active Flows', [SELECT COUNT() FROM FlowVersionView WHERE Status = 'Active']);

        // Apex Classes
        stats.put('Apex Classes', [SELECT COUNT() FROM ApexClass WHERE NamespacePrefix = null]);

        // Apex Triggers
        stats.put('Apex Triggers', [SELECT COUNT() FROM ApexTrigger WHERE NamespacePrefix = null]);

        // Users (active)
        stats.put('Active Users', [SELECT COUNT() FROM User WHERE IsActive = true AND UserType = 'Standard']);

        // Connected Apps
        stats.put('Connected Apps', [SELECT COUNT() FROM ConnectedApplication]);

        return stats;
    }

    @AuraEnabled
    public static void saveSnapshot(Integer healthScore, String limitsJson, String metaJson) {
        Map<String, Object> limits = (Map<String, Object>) JSON.deserializeUntyped(limitsJson);
        Map<String, Object> meta   = (Map<String, Object>) JSON.deserializeUntyped(metaJson);

        OrgHealthSnapshot__c snap = new OrgHealthSnapshot__c();
        snap.HealthScore__c       = healthScore;
        snap.CreatedDate__c       = System.now();

        Map<String, Object> apiLimit = (Map<String, Object>) limits.get('DailyApiRequests');
        if (apiLimit != null) {
            Integer mx = (Integer) apiLimit.get('Max');
            Integer rm = (Integer) apiLimit.get('Remaining');
            snap.ApiLimitPercent__c = mx > 0 ? ((mx - rm) * 100.0 / mx) : 0;
        }

        Map<String, Object> soqlLimit = (Map<String, Object>) limits.get('DailyAsyncApexExecutions');
        if (soqlLimit != null) {
            Integer mx = (Integer) soqlLimit.get('Max');
            Integer rm = (Integer) soqlLimit.get('Remaining');
            snap.SoqlLimitPercent__c = mx > 0 ? ((mx - rm) * 100.0 / mx) : 0;
        }

        snap.ActiveFlows__c    = (Integer) meta.get('Active Flows');
        snap.CustomObjects__c  = (Integer) meta.get('Custom Objects');

        insert snap;
    }

    @AuraEnabled(cacheable=false)
    public static List<OrgHealthSnapshot__c> getSnapshotHistory() {
        return [
            SELECT Id, CreatedDate__c, HealthScore__c, ApiLimitPercent__c,
                   SoqlLimitPercent__c, ActiveFlows__c, CustomObjects__c
            FROM OrgHealthSnapshot__c
            ORDER BY CreatedDate__c DESC
            LIMIT 20
        ];
    }
}
